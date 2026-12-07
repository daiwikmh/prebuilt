import os
from typing import Optional

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile

import vision

app = FastAPI()
TOKEN = os.environ.get("DIGITIZER_TOKEN")


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/digitize")
async def digitize(
    file: UploadFile = File(...),
    scale_m_per_px: Optional[float] = Form(None),
    x_digitizer_token: Optional[str] = Header(None),
):
    if TOKEN and x_digitizer_token != TOKEN:
        raise HTTPException(status_code=401, detail="unauthorized")
    scale = scale_m_per_px if scale_m_per_px is not None else 1.0
    if scale <= 0:
        raise HTTPException(status_code=422, detail="scale must be positive")
    try:
        gray = vision.load_image(await file.read())
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err))
    height, width = gray.shape
    vector = vision.digitize(gray)
    return vision.to_metres(vector, scale, width, height)
