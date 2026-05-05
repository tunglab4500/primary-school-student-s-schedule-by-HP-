/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI((process.env.GEMINI_API_KEY as string) || "");

export async function suggestTimeForTask(taskTitle: string) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
  
  const now = new Date();
  const prompt = `
    You are a smart time management assistant for a 20-year-old student/young professional.
    Current Time: ${now.toString()}
    Task Title: "${taskTitle}"
    
    Suggest the most logical time for this task to be scheduled. 
    Examples:
    - "Buy Coffee" -> maybe 15 minutes from now or tomorrow morning.
    - "Study for Exam" -> maybe starting in 1 hour for a 3-hour block.
    - "Party" -> maybe Friday night.
    
    Response format: Return ONLY a valid ISO 8601 string for the suggested date and time. Do not include any other text.
  `;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    // Validate if it's a date
    const suggestedDate = new Date(text);
    if (isNaN(suggestedDate.getTime())) {
      throw new Error("Invalid date received from AI");
    }
    return suggestedDate;
  } catch (error) {
    console.error("AI Suggestion Error:", error);
    return null;
  }
}
