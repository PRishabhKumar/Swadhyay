import os
import cloudinary
import cloudinary.uploader
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET")
)

def upload_audio_to_cloudinary(file_path: str, shloka_id: str) -> str:
    """
    Uploads a local MP3 file to Cloudinary and returns the secure URL.
    Deletes the local file after a successful upload.
    """
    try:
        response = cloudinary.uploader.upload(
            file_path,
            resource_type="video", # Cloudinary uses "video" for audio files too
            public_id=f"swadhyay/audio/{shloka_id}",
            overwrite=True
        )
        secure_url = response.get("secure_url")
        
        # Cleanup local file if upload is successful
        if secure_url and os.path.exists(file_path):
            os.remove(file_path)
            
        return secure_url
    except Exception as e:
        print(f"Failed to upload audio to Cloudinary for {shloka_id}: {e}")
        return None
