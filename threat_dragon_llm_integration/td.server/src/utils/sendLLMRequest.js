import { generateText, NoObjectGeneratedError } from 'ai';
import { ollama, createOllama } from 'ai-sdk-ollama';
import { openai, createOpenAI } from '@ai-sdk/openai';
import { anthropic, createAnthropic } from '@ai-sdk/anthropic';
import { google, createGoogleGenerativeAI } from '@ai-sdk/google';
import { xai, createXai } from '@ai-sdk/xai';
import { deepseek, createDeepSeek } from '@ai-sdk/deepseek';

const normalizeLLMConfig = (llm) => {
  if (!llm || typeof llm !== 'object' || Array.isArray(llm)) {
    throw new Error('LLM configuration must be a flat object');
  }

  const resolvedApiKey = llm.apiKey ?? llm.APIKey ?? llm.api_key ?? llm.API_KEY ?? '';

  return {
    provider: String(llm.provider || '')
      .trim()
      .toLowerCase(),
    model: String(llm.model || '').trim(),
    temperature: llm.temperature ?? 0.1,
    apiKey: resolvedApiKey,
    baseURL: llm.baseURL ?? llm.baseUrl ?? llm.baseurl ?? '',
  };
};

const tryFallbackParse = (fallbackParser, text) => {
  if (typeof fallbackParser !== 'function') return null;

  try {
    return fallbackParser(text);
  } catch (e) {
    console.warn('Fallback structured-output parser failed:', e);
    return null;
  }
};

const isDeepSeekReasoningModel = (config) =>
  config?.provider === 'deepseek' &&
  /(reasoner|(?:^|[^a-z])r1(?:$|[^a-z]))/i.test(config?.model || '');

export const sendLLMRequest = async (
  llm,
  prompt,
  output = undefined,
  fallbackParser = undefined,
  constantTemperature = undefined,
) => {
  try {
    const config = normalizeLLMConfig(llm);

    if (!config.provider) {
      throw new Error('LLM configuration is missing provider');
    }

    if (!config.model) {
      throw new Error('LLM configuration is missing model');
    }

    const resolvedTemperature =
      typeof constantTemperature === 'number'
        ? constantTemperature
        : typeof config.temperature === 'number'
          ? config.temperature
          : undefined;

    if (output && isDeepSeekReasoningModel(config)) {
      console.warn(
        `DeepSeek model "${config.model}" may not support structured object generation. Prefer deepseek-chat for structured suggestion/deduplication/rating flows.`,
      );
    }

    let model;

    switch (config.provider) {
      case 'ollama': {
        const useCustomProvider = Boolean(config.baseURL || config.apiKey);

        const ollamaProvider = useCustomProvider
          ? createOllama({
              ...(config.baseURL ? { baseURL: config.baseURL } : {}),
              ...(config.apiKey ? { apiKey: config.apiKey } : {}),
            })
          : ollama;

        model = ollamaProvider(config.model, {
          ...(typeof resolvedTemperature === 'number' ? { temperature: resolvedTemperature } : {}),
        });

        break;
      }

      case 'openai': {
        const useCustomProvider = Boolean(config.baseURL || config.apiKey);

        const openaiProvider = useCustomProvider
          ? createOpenAI({
              ...(config.baseURL ? { baseURL: config.baseURL } : {}),
              ...(config.apiKey ? { apiKey: config.apiKey } : {}),
            })
          : openai;

        model = openaiProvider(config.model, {
          ...(typeof resolvedTemperature === 'number' ? { temperature: resolvedTemperature } : {}),
        });

        break;
      }

      case 'anthropic': {
        const useCustomProvider = Boolean(config.baseURL || config.apiKey);

        const anthropicProvider = useCustomProvider
          ? createAnthropic({
              ...(config.baseURL ? { baseURL: config.baseURL } : {}),
              ...(config.apiKey ? { apiKey: config.apiKey } : {}),
            })
          : anthropic;

        model = anthropicProvider(config.model, {
          ...(typeof resolvedTemperature === 'number' ? { temperature: resolvedTemperature } : {}),
        });

        break;
      }

      case 'google': {
        const useCustomProvider = Boolean(config.baseURL || config.apiKey);

        const googleProvider = useCustomProvider
          ? createGoogleGenerativeAI({
              ...(config.baseURL ? { baseURL: config.baseURL } : {}),
              ...(config.apiKey ? { apiKey: config.apiKey } : {}),
            })
          : google;

        model = googleProvider(config.model, {
          ...(typeof resolvedTemperature === 'number' ? { temperature: resolvedTemperature } : {}),
        });

        break;
      }

      case 'xai': {
        const useCustomProvider = Boolean(config.baseURL || config.apiKey);

        const xaiProvider = useCustomProvider
          ? createXai({
              ...(config.baseURL ? { baseURL: config.baseURL } : {}),
              ...(config.apiKey ? { apiKey: config.apiKey } : {}),
            })
          : xai;

        model = xaiProvider(config.model, {
          ...(typeof resolvedTemperature === 'number' ? { temperature: resolvedTemperature } : {}),
        });

        break;
      }

      case 'deepseek': {
        const useCustomProvider = Boolean(config.baseURL || config.apiKey);

        const deepseekProvider = useCustomProvider
          ? createDeepSeek({
              ...(config.baseURL ? { baseURL: config.baseURL } : {}),
              ...(config.apiKey ? { apiKey: config.apiKey } : {}),
            })
          : deepseek;

        model = deepseekProvider(config.model, {
          ...(typeof resolvedTemperature === 'number' ? { temperature: resolvedTemperature } : {}),
        });

        break;
      }

      default: {
        throw new Error(`Unsupported provider: ${config.provider}`);
      }
    }

    const providerOptions = {
      ...(config.provider === 'anthropic' && output
        ? {
            anthropic: {
              structuredOutputMode: 'jsonTool',
            },
          }
        : {}),
    };

    const result = await generateText({
      model,
      prompt,
      maxRetries: 1,
      ...(output ? { output } : {}),
      ...(Object.keys(providerOptions).length > 0 ? { providerOptions } : {}),
    });

    return output ? (result?.output ?? null) : (result?.text ?? '');
  } catch (err) {
    const rawText =
      typeof err?.text === 'string'
        ? err.text
        : typeof err?.cause?.text === 'string'
          ? err.cause.text
          : null;

    if (rawText && typeof fallbackParser === 'function') {
      const recovered = tryFallbackParse(fallbackParser, rawText);

      if (recovered != null) {
        console.warn('Recovered structured output from raw JSON fallback.');
        return recovered;
      }
    }

    if (NoObjectGeneratedError.isInstance?.(err)) {
      console.error('LLM structured output failed:', {
        cause: err?.cause ?? null,
        text: err?.text ?? null,
      });
    } else {
      console.error('LLM request failed:', err?.message ?? err);

      if (rawText) {
        console.error('Raw structured-output text that failed validation:', rawText);
      }
    }

    return null;
  }
};
