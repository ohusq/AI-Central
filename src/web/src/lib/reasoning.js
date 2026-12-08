// Reasoning/CoT tag definitions for various model families
// Used to filter reasoning tokens from model responses

export const REASONING_TAGS = {
  // DeepSeek (R1 / V3)
  deepseek: {
    reasoning: [
      { start: "<｜tool▁calls▁begin｜>", end: "<｜tool▁calls▁end｜>" },
      { start: "<｜tool▁call▁begin｜>", end: "<｜tool▁call▁end｜>" },
      { start: "<｜tool▁outputs▁begin｜>", end: "<｜tool▁outputs▁end｜>" },
      { start: "<｜end▁of▁sentence｜>", end: null }, // self-closing
    ],
    // DeepSeek also uses </think> for reasoning
    reasoningInline: ["<｜begin▁of▁sentence｜>", "<｜end▁of▁sentence｜>"],
  },

  // Qwen (2.5 / 3 / QwQ)
  qwen: {
    reasoning: [
      { start: "<|tool_calls_begin|>", end: "<|tool_calls_end|>" },
      { start: "<|tool_call_begin|>", end: "<|tool_call_end|>" },
      { start: "<|tool_outputs_begin|>", end: "<|tool_outputs_end|>" },
      { start: "<|endoftext|>", end: null },
    ],
    reasoningInline: ["<|tool_call|>", "<|tool_response|>"],
  },

  // Llama 3 / 3.1 / 3.2 / 3.3
  llama: {
    reasoning: [
      { start: "<|python_tag|>", end: null },
      { start: "<|eom_id|>", end: null },
      { start: "<|eot_id|>", end: null },
      { start: "<|end_of_text|>", end: null },
    ],
    reasoningInline: [],
  },

  // Llama 2
  llama2: {
    reasoning: [
      { start: "<s>", end: "</s>" },
    ],
    reasoningInline: [],
  },

  // Gemma (2 / 3)
  gemma: {
    reasoning: [
      { start: "<end_of_turn>", end: null },
    ],
    reasoningInline: [],
  },

  // Gemma 4
  gemma4: {
    reasoning: [
      { start: "<|thought|>", end: "<|/thought|>" },
      { start: "<|tool_call|>", end: "<|tool_call|>" },
      { start: "<|tool_response|>", end: "<|tool_response|>" },
      { start: "<|turn|>", end: null },
    ],
    reasoningInline: [],
  },

  // Mistral / Mixtral
  mistral: {
    reasoning: [
      { start: "[THINK]", end: "[/THINK]" },
      { start: "<tool_call>", end: "<tool_call>" },
      { start: "<tool_response>", end: "<tool_response>" },
      { start: "<s>", end: "</s>" },
    ],
    reasoningInline: [],
  },

  // OpenAI gpt-oss / Harmony
  openai_harmony: {
    reasoning: [
      { start: "<|channel|>analysis", end: "<|channel|>final" },
      { start: "<|call|>", end: "<|return|>" },
      { start: "<|end|>", end: null },
    ],
    reasoningInline: [],
  },

  // OpenAI ChatML / Legacy
  openai_chatml: {
    reasoning: [
      { start: "<|im_start|>", end: "<|im_end|>" },
      { start: "<|endoftext|>", end: null },
    ],
    reasoningInline: [],
  },

  // Cohere (Command R / R+ / R7B)
  cohere: {
    reasoning: [
      { start: "<|START_THINKING|>", end: "<|END_THINKING|>" },
      { start: "<|START_ACTION|>", end: "<|END_ACTION|>" },
      { start: "<|START_TOOL_RESULT|>", end: "<|END_TOOL_RESULT|>" },
      { start: "<|END_OF_TURN_TOKEN|>", end: null },
    ],
    reasoningInline: [],
  },

  // GLM (GLM-4 / Z1)
  glm: {
    reasoning: [
      { start: "<|observation|>", end: null },
      { start: "<|user|>", end: "<|assistant|>" },
      { start: "<|endoftext|>", end: null },
    ],
    reasoningInline: [],
  },

  // Phi (Phi-3 / Phi-4)
  phi: {
    reasoning: [
      { start: "<|tool_call|>", end: "<|/tool_call|>" },
      { start: "<|end|>", end: null },
      { start: "<|endoftext|>", end: null },
    ],
    reasoningInline: [],
  },

  // Hermes (Nous Research)
  hermes: {
    reasoning: [
      { start: "<|tool_call|>", end: "<|tool_call|>" },
      { start: "<|tool_response|>", end: "<|tool_response|>" },
      { start: "<|endoftext|>", end: null },
    ],
    reasoningInline: [],
  },

  // Olmo (Olmo 2 / 3)
  olmo: {
    reasoning: [
      { start: "<function_calls>", end: "</function_calls>" },
      { start: "<|endoftext|>", end: null },
    ],
    reasoningInline: [],
  },

  // MiniMax (M1 / M2.5 / Text-01)
  minimax: {
    reasoning: [
      { start: "<tool_calls>", end: "</tool_calls>" },
      { start: "<|eos|>", end: null },
    ],
    reasoningInline: [],
  },

  // Granite (IBM Granite 3 / 4)
  granite: {
    reasoning: [
      { start: "<|tool_call|>", end: null },
      { start: "<|end_of_text|>", end: null },
    ],
    reasoningInline: [],
  },

  // Nemotron (NVIDIA)
  nemotron: {
    reasoning: [
      { start: "<|tool_call|>", end: "<|tool_call|>" },
      { start: "<|eot_id|>", end: null },
    ],
    reasoningInline: [],
  },

  // StepFun (Step-R1 / Step-2)
  stepfun: {
    reasoning: [
      { start: "<|tool_calls_begin|>", end: "<|tool_calls_end|>" },
      { start: "<|EOT|>", end: null },
    ],
    reasoningInline: [],
  },

  // Generic </think> tags (used by many models)
  generic: {
    reasoning: [
      { start: "<think>", end: "</think>" },
      { start: "<thinking>", end: "</thinking>" },
      { start: "<reasoning>", end: "</reasoning>" },
    ],
    reasoningInline: [],
  },
};

// Model family detection patterns
// Order matters - more specific patterns should come first
export const MODEL_FAMILY_PATTERNS = [
  { family: "stepfun", patterns: [/step[-\s]?[r12]/i, /stepfun/i] },
  { family: "deepseek", patterns: [/deepseek/i, /r1/i, /v3/i] },
  { family: "qwen", patterns: [/qwen/i, /qwq/i] },
  { family: "llama", patterns: [/llama[-\s]?3/i, /llama[-\s]?3\.[123]/i] },
  { family: "llama2", patterns: [/llama[-\s]?2/i] },
  { family: "gemma4", patterns: [/gemma[-\s]?4/i] },
  { family: "gemma", patterns: [/gemma/i] },
  { family: "mistral", patterns: [/mistral/i, /mixtral/i] },
  { family: "openai_harmony", patterns: [/gpt-oss/i, /harmony/i] },
  { family: "openai_chatml", patterns: [/gpt-4/i, /gpt-3/i, /chatml/i] },
  { family: "cohere", patterns: [/command[-\s]?r/i, /cohere/i] },
  { family: "glm", patterns: [/glm[-\s]?4/i, /z1/i] },
  { family: "phi", patterns: [/phi[-\s]?[34]/i] },
  { family: "hermes", patterns: [/hermes/i, /nous/i] },
  { family: "olmo", patterns: [/olmo/i] },
  { family: "minimax", patterns: [/minimax/i, /m1/i, /m2\.5/i, /text-01/i] },
  { family: "granite", patterns: [/granite/i] },
  { family: "nemotron", patterns: [/nemotron/i] },
];

/**
 * Detect model family from model name
 */
export function detectModelFamily(modelName) {
  if (!modelName) return "generic";

  for (const { family, patterns } of MODEL_FAMILY_PATTERNS) {
    for (const pattern of patterns) {
      if (pattern.test(modelName)) {
        return family;
      }
    }
  }
  return "generic";
}

/**
 * Get reasoning tag definitions for a model family
 */
export function getReasoningTags(modelName) {
  const family = detectModelFamily(modelName);
  return REASONING_TAGS[family] || REASONING_TAGS.generic;
}

/**
 * Filter reasoning/CoT tags from text
 * Returns { filteredText, reasoningSegments[] }
 */
export function filterReasoning(text, modelName) {
  if (!text) return { filteredText: "", reasoningSegments: [] };

  const tags = getReasoningTags(modelName);
  let filteredText = text;
  const reasoningSegments = [];

  // Process block-style reasoning tags (with start/end)
  for (const { start, end } of tags.reasoning) {
    if (!end) {
      // Self-closing tag - remove it entirely
      const regex = new RegExp(escapeRegExp(start), "g");
      filteredText = filteredText.replace(regex, "");
    } else {
      // Block tag - extract content between start and end
      const regex = new RegExp(
        `${escapeRegExp(start)}[\\s\\S]*?${escapeRegExp(end)}`,
        "g"
      );
      let match;
      while ((match = regex.exec(text)) !== null) {
        const fullMatch = match[0];
        // Extract content between tags
        const content = fullMatch
          .slice(start.length, -end.length)
          .trim();
        if (content) {
          reasoningSegments.push({
            type: "block",
            tag: start,
            content,
            startIndex: match.index,
            endIndex: match.index + fullMatch.length,
          });
        }
      }
      // Remove the tags and their content from filtered text
      filteredText = filteredText.replace(regex, "");
    }
  }

  // Process inline reasoning tags
  for (const tag of tags.reasoningInline) {
    const regex = new RegExp(escapeRegExp(tag), "g");
    filteredText = filteredText.replace(regex, "");
  }

  // Clean up extra whitespace
  filteredText = filteredText
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();

  return { filteredText, reasoningSegments };
}

/**
 * Escape special regex characters
 */
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Check if text contains reasoning tags for a model
 */
export function hasReasoningTags(text, modelName) {
  if (!text) return false;
  const tags = getReasoningTags(modelName);

  for (const { start, end } of tags.reasoning) {
    if (text.includes(start)) return true;
  }
  for (const tag of tags.reasoningInline) {
    if (text.includes(tag)) return true;
  }
  return false;
}