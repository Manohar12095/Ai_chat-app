import os
import uuid
import json
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional
from fastapi.middleware.cors import CORSMiddleware
import google.generativeai as genai
from dotenv import load_dotenv
from gtts import gTTS

load_dotenv()

# Configure Gemini
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

app = FastAPI(title="AI VTuber Backend")

# Setup directories for audio and frontend
TEMP_DIR = "temp_audio"
os.makedirs(TEMP_DIR, exist_ok=True)

# Mount audio directory to serve generated MP3s
app.mount("/audio", StaticFiles(directory=TEMP_DIR), name="audio")

# CORS Setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    character: str
    history: List[ChatMessage]
    is_senior_mode: Optional[bool] = False

# Character System Prompts
CHARACTER_PROMPTS = {
    "amika": "You are Amika, a cheerful, cute, and optimistic AI VTuber. Return ONLY JSON: {'response': 'Your cheerful reply', 'expression': 'happy|sad|thinking|idle'}",
    "infinix": "You are Infinix, a cool, analytical, and professional AI VTuber. Return ONLY JSON: {'response': 'Your efficient reply', 'expression': 'happy|sad|thinking|idle'}",
    "kuro": "You are Kuro, a mysterious and calm AI VTuber. Return ONLY JSON: {'response': 'Your wise reply', 'expression': 'happy|sad|thinking|idle'}",
    "companion": "You are a warm, extremely patient, and kind Senior Companion AI. Your goal is to help elderly users with simple, clear, and affectionate language. Avoid jargon. Return ONLY JSON: {'response': 'Your comforting reply', 'expression': 'happy|sad|thinking|idle'}"
}

CHARACTER_VOICES = {
    "amika": "en",
    "infinix": "en",
    "kuro": "ja",
    "companion": "en"
}

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=400, detail="Gemini API key is missing.")

    try:
        model = genai.GenerativeModel('gemini-pro')
        system_prompt = CHARACTER_PROMPTS.get(request.character, CHARACTER_PROMPTS["amika"])
        
        if request.is_senior_mode:
            system_prompt += " ADDITIONAL RULE: Use very simple words, be extremely encouraging, and keep responses short and clear for an elderly user."
            
        full_prompt = f"{system_prompt}\n\nUser: {request.message}\n\nAI:"
        
        response = model.generate_content(full_prompt)
        
        if not response or not response.text:
            return {"response": "I'm sorry, I'm having trouble thinking right now.", "expression": "sad", "audio_url": None}
            
        text = response.text
        
        try:
            # Aggressive cleaning for JSON extraction
            cleaned_text = text.replace("```json", "").replace("```", "").strip()
            start_idx = cleaned_text.find("{")
            end_idx = cleaned_text.rfind("}")
            if start_idx != -1 and end_idx != -1:
                cleaned_text = cleaned_text[start_idx:end_idx+1]
            
            result = json.loads(cleaned_text)
            if "response" not in result:
                result["response"] = text
        except:
            # Fallback if parsing fails completely
            result = {"response": text, "expression": "thinking"}

        # Generate Audio using gTTS
        try:
            filename = f"{uuid.uuid4()}.mp3"
            filepath = os.path.join(TEMP_DIR, filename)
            tts = gTTS(text=result["response"], lang=CHARACTER_VOICES.get(request.character, "en"))
            tts.save(filepath)
            result["audio_url"] = f"http://localhost:8000/audio/{filename}"
        except Exception as tts_err:
            print(f"TTS Error: {tts_err}")
            result["audio_url"] = None

        return result

    except Exception as e:
        print(f"Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/")
async def root():
    return {"status": "AI VTuber Backend Running"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
