import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateLessonData(transcript: string) {
  const result = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Convert this YouTube transcript into a structured JSON educational module for Mindstix Foundation.
    Multilingual Support: Always provide the title and summary in English, Marathi, and Hindi (Trilingual approach).
    Constraint: Output raw JSON only. Ensure the Marathi translation uses student-friendly, simple vocabulary.

    Transcript:
    ${transcript}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          lesson: {
            type: Type.OBJECT,
            properties: {
              title_en: { type: Type.STRING },
              title_mr: { type: Type.STRING },
              title_hi: { type: Type.STRING },
              difficulty: { type: Type.STRING, enum: ["Foundation", "Intermediate", "Advanced"] },
              summary: {
                type: Type.OBJECT,
                properties: {
                  en: { type: Type.STRING },
                  mr: { type: Type.STRING },
                  hi: { type: Type.STRING }
                }
              }
            },
            required: ["title_en", "title_mr", "title_hi", "difficulty", "summary"]
          },
          curriculum: {
            type: Type.OBJECT,
            properties: {
              chapters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    time: { type: Type.STRING },
                    label: { type: Type.STRING }
                  }
                }
              },
              key_concepts: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            }
          },
          assessment: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                q: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correct: { type: Type.INTEGER },
                hint: { type: Type.STRING }
              }
            }
          }
        },
        required: ["lesson", "curriculum", "assessment"]
      }
    }
  });

  return JSON.parse(result.text);
}
