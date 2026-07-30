import { createLimiter } from './limitConcurrency.js';

const LOCAL_BASEURL_CONCURRENCY = 1;
const DEFAULT_CLOUD_BASEURL_CONCURRENCY = 50;
const OLLAMA_CLOUD_BASEURL_CONCURRENCY = 7;

const DEFAULT_BASEURL_BY_PROVIDER = {
  ollama: 'http://localhost:11434',
};

const cloudBaseUrlConcurrency = new Map();
const baseUrlLimiters = new Map();

const normalizeUrl = (value) => value.toString().trim().replace(/\/+$/, '').toLowerCase();

const tryParseUrl = (value) => {
  try {
    return new URL(value);
  } catch {
    return null;
  }
};

const normalizeBaseUrl = (member, { includeProviderDefault = false } = {}) => {
  const baseURL = member?.baseURL ?? member?.baseUrl ?? member?.baseurl ?? '';

  if (baseURL) {
    return normalizeUrl(baseURL);
  }

  if (!includeProviderDefault) {
    return '';
  }

  const provider = (member?.provider || '').toString().trim().toLowerCase();
  const providerDefault = DEFAULT_BASEURL_BY_PROVIDER[provider] || '';

  return providerDefault ? normalizeUrl(providerDefault) : '';
};

const normalizeLocalMachineKey = (member = {}) => {
  const baseUrl = normalizeBaseUrl(member, { includeProviderDefault: true });
  if (!baseUrl) return '';

  const parsed = tryParseUrl(baseUrl);
  if (parsed?.hostname) {
    return parsed.hostname.toLowerCase();
  }

  return baseUrl
    .replace(/^[a-z]+:\/\//i, '')
    .split(/[/?#]/, 1)[0]
    .replace(/:\d+$/, '')
    .toLowerCase();
};

const limiterKeyFor = (member = {}) => {
  const provider = (member?.provider || 'unknown').toString().trim().toLowerCase();
  const baseUrl = normalizeBaseUrl(member, { includeProviderDefault: true });

  if (member?.localModel) {
    const localMachine = normalizeLocalMachineKey(member);
    return `local:${localMachine || baseUrl || provider}`;
  }

  return `cloud:${baseUrl || provider}`;
};

const maxConcurrencyFor = (member = {}) => {
  if (member?.localModel) {
    return LOCAL_BASEURL_CONCURRENCY;
  }

  const normalizedBaseUrl = normalizeBaseUrl(member, {
    includeProviderDefault: true,
  });
  const configuredConcurrency = cloudBaseUrlConcurrency.get(normalizedBaseUrl);
  if (Number.isFinite(configuredConcurrency) && configuredConcurrency > 0) {
    return configuredConcurrency;
  }

  const provider = (member?.provider || '').toString().trim().toLowerCase();
  if (provider === 'ollama') {
    return OLLAMA_CLOUD_BASEURL_CONCURRENCY;
  }

  return DEFAULT_CLOUD_BASEURL_CONCURRENCY;
};

export function limiterFor(member) {
  const key = limiterKeyFor(member);

  if (!baseUrlLimiters.has(key)) {
    baseUrlLimiters.set(key, createLimiter(maxConcurrencyFor(member)));
  }

  return baseUrlLimiters.get(key);
}

export function setBaseUrlConcurrency(config = {}) {
  for (const [baseUrl, max] of Object.entries(config)) {
    const normalized = (baseUrl || '').toString().trim().toLowerCase();
    const parsed = Number(max);

    if (!Number.isFinite(parsed) || parsed <= 0) continue;

    cloudBaseUrlConcurrency.set(normalized, parsed);
  }
}

export const setProviderConcurrency = setBaseUrlConcurrency;

export default { limiterFor, setBaseUrlConcurrency, setProviderConcurrency };
