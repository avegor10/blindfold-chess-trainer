import { pipeline, type AutomaticSpeechRecognitionPipeline, type ProgressInfo } from '@huggingface/transformers'
import type { WhisperRequest, WhisperResponse } from '../utils/whisper'

const scope = self as unknown as {
  postMessage: (message: WhisperResponse) => void
  onmessage: ((event: MessageEvent<WhisperRequest>) => void) | null
}

let model: Promise<AutomaticSpeechRecognitionPipeline> | null = null

// 'progress_total' aggregates all model files, including ones not started yet.
function progress_callback(info: ProgressInfo) {
  if (info.status !== 'progress_total') return
  scope.postMessage({ type: 'progress', progress: Math.min(99, Math.round(info.progress)) })
}

async function create(): Promise<AutomaticSpeechRecognitionPipeline> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu
  if (await gpu?.requestAdapter().catch(() => null)) {
    try {
      return await pipeline('automatic-speech-recognition', 'onnx-community/whisper-tiny', {
        device: 'webgpu',
        dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' },
        progress_callback,
      })
    } catch {
      // fall back to WASM
    }
  }
  return pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
    device: 'wasm',
    dtype: 'q8',
    progress_callback,
  })
}

scope.onmessage = async ({ data }) => {
  try {
    model ??= create()
    const recognize = await model
    if (data.type === 'load') {
      scope.postMessage({ type: 'ready' })
      return
    }
    const output = await recognize(data.audio, {
      language: data.lang === 'ru' ? 'russian' : 'english',
      task: 'transcribe',
    })
    const text = (Array.isArray(output) ? output[0] : output)?.text ?? ''
    scope.postMessage({ type: 'result', id: data.id, text: text.trim() })
  } catch {
    if (data.type === 'load') scope.postMessage({ type: 'error' })
    else scope.postMessage({ type: 'result', id: data.id, text: null })
  }
}
