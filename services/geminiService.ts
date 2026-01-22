import { GoogleGenAI, Type, GenerateContentResponse, Modality } from "@google/genai";
import { UserProfile } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export interface GeminiResult {
  text: string;
  sources?: { title: string; uri: string }[];
  isError?: boolean;
}

export interface VideoResult {
  title: string;
  url: string;
  videoId: string | null;
}

/**
 * Translates low-level API errors into student-friendly messages.
 */
const handleApiError = (error: any): string => {
  console.error("StudyMate API Error:", error);
  
  const message = error?.message?.toLowerCase() || "";
  
  if (message.includes("api_key_invalid") || message.includes("401") || message.includes("403")) {
    return "StudyMate is having trouble verifying your access. Please contact support or check your connection.";
  }
  
  if (message.includes("429") || message.includes("quota") || message.includes("rate limit")) {
    return "StudyMate is very popular right now! We've hit a temporary limit. Please wait about 30 seconds and try your question again.";
  }
  
  if (message.includes("500") || message.includes("503") || message.includes("overloaded") || message.includes("deadline")) {
    return "The educational database is currently under heavy load. We're working on it! Please try again in a moment.";
  }

  if (message.includes("safety") || message.includes("blocked") || message.includes("candidate")) {
    return "I couldn't generate a response due to safety filters. Please ensure your question is related to your academic syllabus.";
  }

  if (!navigator.onLine) {
    return "It looks like you're offline. Please check your internet connection and try refreshing the page.";
  }

  return "I encountered a minor hiccup while processing that. Please try rephrasing your question or clicking search again.";
};

async function callWithRetry<T>(fn: () => Promise<T>, retries = 2, delay = 1500): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const isTransient = 
      error?.message?.includes("429") || 
      error?.message?.includes("quota") || 
      error?.message?.includes("500") || 
      error?.message?.includes("503");
    
    if (isTransient && retries > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
      return callWithRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
}

const extractVideoId = (url: string): string | null => {
  const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[7].length === 11) ? match[7] : null;
};

export const searchVideos = async (
  topic: string,
  language: string,
  profile: UserProfile
): Promise<VideoResult[]> => {
  const model = 'gemini-3-flash-preview';
  // Enhanced prompt to ensure syllabus alignment and language accuracy
  const prompt = `Act as an expert educational content curator for Indian schools (${profile.board} board).
  Find exactly 5 high-quality, long-form YouTube video lessons for a student in ${profile.studentClass}.
  Topic: "${topic}".
  Preferred Explanation Language: ${language}.
  
  CRITICAL REQUIREMENTS:
  1. Only return videos that are relevant to the Indian school syllabus (NCERT/State Boards).
  2. Prioritize channels like Khan Academy India, Unacademy, Byju's, Physics Wallah, or similar reputable teachers.
  3. Ensure the video matches the language "${language}".
  
  Provide a list of video titles and their direct YouTube URLs.`;

  try {
    const result = await callWithRetry(async () => {
      return await ai.models.generateContent({
        model,
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
    });

    const chunks = result.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const videos: VideoResult[] = chunks
      .filter((chunk: any) => chunk.web && (chunk.web.uri.includes('youtube.com') || chunk.web.uri.includes('youtu.be')))
      .map((chunk: any) => ({
        title: chunk.web.title,
        url: chunk.web.uri,
        videoId: extractVideoId(chunk.web.uri)
      }))
      .filter((v: VideoResult) => v.videoId !== null);

    return videos;
  } catch (error) {
    console.error("Video Search Error:", error);
    return [];
  }
};

export const getGeminiResponse = async (
  prompt: string, 
  profile: UserProfile, 
  imageData?: string,
  useSearch: boolean = false
): Promise<GeminiResult> => {
  const model = 'gemini-3-pro-preview';
  
  const systemInstruction = `You are "StudyMate AI", providing answers in the style of a "Google AI Overview" for an Indian ${profile.studentClass} student (${profile.board} Board).
  
  STRUCTURE:
  - 1-2 sentence direct summary.
  - "### Step X: Title" for derivations/procedures.
  - LaTeX ($...$ or $$...$$) for ALL math.
  - Bullet points for facts.
  
  TONE: Encouraging academic expert.`;

  try {
    const result = await callWithRetry(async () => {
      const parts: any[] = [{ text: prompt }];
      
      if (imageData) {
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: imageData.split(',')[1],
          },
        });
      }

      const config: any = {
        systemInstruction,
        temperature: 0.1,
        thinkingConfig: { thinkingBudget: 4000 },
      };

      if (useSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      return await ai.models.generateContent({
        model,
        contents: { parts },
        config,
      });
    });

    const sources = result.candidates?.[0]?.groundingMetadata?.groundingChunks
      ?.filter((chunk: any) => chunk.web)
      ?.map((chunk: any) => ({
        title: chunk.web.title,
        uri: chunk.web.uri
      }));

    if (!result.text) {
      throw new Error("Empty response received from AI.");
    }

    return {
      text: result.text,
      sources: sources && sources.length > 0 ? sources : undefined
    };
  } catch (error) {
    return { 
      text: `### Technical Notice\n${handleApiError(error)}`,
      isError: true 
    };
  }
};

export const generateTTS = async (text: string): Promise<string | undefined> => {
  try {
    const cleanText = text.replace(/[*#$]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
    
    const result = await callWithRetry(async () => {
      return await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `Explain this academic concept clearly and simply: ${cleanText}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });
    });
    return result.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  } catch (error) {
    console.warn("TTS Generation Error (Ignored for UX):", error);
    return undefined;
  }
};

export const generateStudyMaterial = async (
  topic: string, 
  profile: UserProfile,
  subject?: string
): Promise<{ title: string; sections: { title: string; content: string }[] }> => {
  const model = 'gemini-3-flash-preview';
  try {
    const result = await callWithRetry(async () => {
      return await ai.models.generateContent({
        model,
        contents: `Act as an expert textbook author for ${profile.board} ${profile.studentClass} ${subject || ''}. 
        Generate comprehensive study notes for: "${topic}". Format as JSON.`,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                  },
                  required: ["title", "content"]
                }
              }
            },
            required: ["title", "sections"]
          }
        }
      });
    });
    
    const parsed = JSON.parse(result.text || "{}");
    if (!parsed.sections || !Array.isArray(parsed.sections)) {
      throw new Error("Invalid study material structure.");
    }
    return parsed;
  } catch (error) {
    return {
      title: "Notice: Revision Guide Offline",
      sections: [{ 
        title: "Educational Server Busy", 
        content: handleApiError(error) 
      }]
    };
  }
};