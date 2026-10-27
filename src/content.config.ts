import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

const metadataDefinition = () =>
  z
    .object({
      title: z.string().optional(),
      ignoreTitleTemplate: z.boolean().optional(),

      canonical: z.url().optional(),

      robots: z
        .object({
          index: z.boolean().optional(),
          follow: z.boolean().optional(),
        })
        .optional(),

      description: z.string().optional(),

      openGraph: z
        .object({
          url: z.string().optional(),
          siteName: z.string().optional(),
          images: z
            .array(
              z.object({
                url: z.string(),
                width: z.number().optional(),
                height: z.number().optional(),
              })
            )
            .optional(),
          locale: z.string().optional(),
          type: z.string().optional(),
        })
        .optional(),

      twitter: z
        .object({
          handle: z.string().optional(),
          site: z.string().optional(),
          cardType: z.string().optional(),
        })
        .optional(),
    })
    .optional();

const postCollection = defineCollection({
  loader: glob({ pattern: ['*.md', '*.mdx'], base: 'src/content/post' }),
  schema: z.object({
    publishDate: z.date().optional(),
    updateDate: z.date().optional(),
    draft: z.boolean().optional(),

    title: z.string(),
    excerpt: z.string().optional(),
    image: z.string().optional(),

    category: z.string().optional(),
    tags: z.array(z.string()).optional(),
    author: z.string().optional(),

    metadata: metadataDefinition(),
  }),
});

const modelsCollection = defineCollection({
  loader: glob({ pattern: '*.yaml', base: 'src/content/models' }),
  schema: z.object({
    id: z.string(),
    displayName: z.string(),
    huggingfaceId: z.string(),
    huggingfaceUrl: z.url(),
    status: z.enum(['main', 'evaluating', 'deprecated']),
    badges: z.object({
      tool: z.boolean().default(false),
      reasoning: z.boolean().default(false),
      multimodal: z.boolean().default(false),
      research: z.boolean().default(false),
    }),
    contextTokens: z.number().optional(),
    parameters: z.string().optional(),
    quantization: z.string().optional(),
    logo: z.string().optional(),
    multimodalKinds: z.array(z.enum(['image', 'video', 'audio'])).optional(),
    disableReasoningSnippet: z.string().optional(),
    enableReasoningSnippet: z.string().optional(),
    preserveReasoningSnippet: z.string().optional(),
    reasoningEffortSnippet: z.string().optional(),
    toolCallingDocsUrl: z.url().optional(),
    isEmbedding: z.boolean().default(false),
    sortOrder: z.number(),
    summary: z.string(),
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    bestFor: z.array(z.string()),
  }),
});

export const collections = {
  post: postCollection,
  docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
  models: modelsCollection,
};
