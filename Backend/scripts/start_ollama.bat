@echo off
:: Set the model storage path
set OLLAMA_MODELS=E:\ollama_models\models
echo Starting Ollama with models at %OLLAMA_MODELS%...
:: Start the server
ollama serve
