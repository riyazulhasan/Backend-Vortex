import { pipeline } from '@xenova/transformers';
import OpenAI from 'openai';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import { MultiModalItem, ImageProcessingResult, AudioProcessingResult, TextProcessingResult, MultiModalConfig } from './types.js';

export class MultiModalProcessor {
  private openai?: OpenAI;
  private config: MultiModalConfig;
  private clipModel: any;
  private whisperModel: any;
  private isModelsLoaded = false;

  constructor(config: MultiModalConfig) {
    this.config = config;
    if (config.openai) {
      this.openai = new OpenAI({ apiKey: config.openai.apiKey });
    }
  }

  async initialize(): Promise<void> {
    try {
      // Load CLIP model for image processing
      if (this.config.processing.enableImageProcessing) {
        this.clipModel = await pipeline('image-feature-extraction', 'Xenova/clip-vit-base-patch32');
      }

      // Load Whisper model for audio processing
      if (this.config.processing.enableAudioProcessing) {
        this.whisperModel = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en');
      }

      this.isModelsLoaded = true;
      console.log('Multi-modal processor models loaded successfully');
    } catch (error) {
      console.error('Failed to load multi-modal processor models:', error);
      throw error;
    }
  }

  async processImage(imageBuffer: Buffer, filename?: string): Promise<ImageProcessingResult> {
    if (!this.isModelsLoaded || !this.clipModel) {
      throw new Error('Image processing not available');
    }

    try {
      // Process image with Sharp
      const imageInfo = await sharp(imageBuffer).metadata();
      
      // Generate description using OpenAI Vision API if available
      let description = '';
      if (this.openai) {
        try {
          const response = await this.openai.chat.completions.create({
            model: this.config.openai!.visionModel,
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: 'Describe this image in detail, focusing on the main subjects, objects, and visual elements.',
                  },
                  {
                    type: 'image_url',
                    image_url: {
                      url: `data:image/jpeg;base64,${imageBuffer.toString('base64')}`,
                    },
                  },
                ],
              },
            ],
            max_tokens: 500,
          });
          description = response.choices[0]?.message?.content || '';
        } catch (error) {
          console.warn('Failed to generate image description with OpenAI:', error);
        }
      }

      // Generate CLIP embedding
      const embedding = await this.clipModel(imageBuffer, { pooling: 'mean', normalize: true });
      const embeddingArray = Array.from(embedding.data);

      return {
        description,
        embedding: embeddingArray,
        metadata: {
          width: imageInfo.width || 0,
          height: imageInfo.height || 0,
          format: imageInfo.format || 'unknown',
          size: imageBuffer.length,
        },
      };
    } catch (error) {
      console.error('Error processing image:', error);
      throw new Error('Failed to process image');
    }
  }

  async processAudio(audioBuffer: Buffer, filename?: string): Promise<AudioProcessingResult> {
    if (!this.isModelsLoaded || !this.whisperModel) {
      throw new Error('Audio processing not available');
    }

    try {
      // Transcribe audio using Whisper
      const transcription = await this.whisperModel(audioBuffer, {
        return_timestamps: false,
        chunk_length_s: 30,
      });

      // Generate text embedding for the transcription
      let embedding: number[] = [];
      if (this.openai) {
        try {
          const response = await this.openai.embeddings.create({
            model: this.config.openai!.embeddingModel,
            input: transcription.text,
          });
          embedding = response.data[0].embedding;
        } catch (error) {
          console.warn('Failed to generate audio embedding with OpenAI:', error);
        }
      }

      return {
        transcription: transcription.text,
        embedding,
        metadata: {
          duration: transcription.duration || 0,
          format: this.getAudioFormat(filename),
          size: audioBuffer.length,
          language: transcription.language,
        },
      };
    } catch (error) {
      console.error('Error processing audio:', error);
      throw new Error('Failed to process audio');
    }
  }

  async processText(text: string): Promise<TextProcessingResult> {
    let embedding: number[] = [];
    
    if (this.openai) {
      try {
        const response = await this.openai.embeddings.create({
          model: this.config.openai!.embeddingModel,
          input: text,
        });
        embedding = response.data[0].embedding;
      } catch (error) {
        console.warn('Failed to generate text embedding with OpenAI:', error);
      }
    }

    return {
      embedding,
      metadata: {
        length: text.length,
        wordCount: text.split(/\s+/).length,
        language: this.detectLanguage(text),
      },
    };
  }

  async createMultiModalItem(
    type: 'text' | 'image' | 'audio',
    content: string,
    metadata: any,
    filename?: string
  ): Promise<MultiModalItem> {
    let processingResult: ImageProcessingResult | AudioProcessingResult | TextProcessingResult;

    switch (type) {
      case 'image':
        const imageBuffer = Buffer.from(content, 'base64');
        processingResult = await this.processImage(imageBuffer, filename);
        break;
      
      case 'audio':
        const audioBuffer = Buffer.from(content, 'base64');
        processingResult = await this.processAudio(audioBuffer, filename);
        break;
      
      case 'text':
        processingResult = await this.processText(content);
        break;
      
      default:
        throw new Error(`Unsupported type: ${type}`);
    }

    return {
      id: uuidv4(),
      type,
      content,
      metadata: {
        ...metadata,
        ...processingResult.metadata,
        filename,
        mimeType: this.getMimeType(type, filename),
        ...(type === 'image' && 'description' in processingResult ? { description: processingResult.description } : {}),
        ...(type === 'audio' && 'transcription' in processingResult ? { transcription: processingResult.transcription } : {}),
      },
      embedding: processingResult.embedding,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  private getAudioFormat(filename?: string): string {
    if (!filename) return 'unknown';
    const ext = filename.split('.').pop()?.toLowerCase();
    const formats: Record<string, string> = {
      'mp3': 'audio/mpeg',
      'wav': 'audio/wav',
      'm4a': 'audio/mp4',
      'ogg': 'audio/ogg',
      'flac': 'audio/flac',
    };
    return formats[ext || ''] || 'audio/unknown';
  }

  private getMimeType(type: string, filename?: string): string {
    if (type === 'text') return 'text/plain';
    if (type === 'image') return 'image/jpeg'; // Default for images
    if (type === 'audio') return this.getAudioFormat(filename);
    return 'application/octet-stream';
  }

  private detectLanguage(text: string): string {
    // Simple language detection - in production, use a proper language detection library
    const commonWords = {
      en: ['the', 'and', 'is', 'in', 'to', 'of', 'a', 'that', 'it', 'with'],
      es: ['el', 'la', 'de', 'que', 'y', 'a', 'en', 'un', 'es', 'se'],
      fr: ['le', 'de', 'et', 'à', 'un', 'il', 'être', 'et', 'en', 'avoir'],
      de: ['der', 'die', 'und', 'in', 'den', 'von', 'zu', 'das', 'mit', 'sich'],
    };

    const words = text.toLowerCase().split(/\s+/);
    const scores: Record<string, number> = {};

    for (const [lang, common] of Object.entries(commonWords)) {
      scores[lang] = common.reduce((score, word) => {
        return score + (words.includes(word) ? 1 : 0);
      }, 0);
    }

    const detectedLang = Object.entries(scores).reduce((a, b) => scores[a[0]] > scores[b[0]] ? a : b)[0];
    return detectedLang;
  }

  async batchProcess(items: Array<{ type: 'text' | 'image' | 'audio'; content: string; metadata: any; filename?: string }>): Promise<MultiModalItem[]> {
    const results: MultiModalItem[] = [];
    
    for (let i = 0; i < items.length; i += this.config.processing.batchSize) {
      const batch = items.slice(i, i + this.config.processing.batchSize);
      const batchResults = await Promise.all(
        batch.map(item => this.createMultiModalItem(item.type, item.content, item.metadata, item.filename))
      );
      results.push(...batchResults);
    }
    
    return results;
  }
}
