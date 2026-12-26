import { GoogleGenAI } from '@google/genai';
import type {
  AiParsedFilters,
  DashboardAnalytics,
  JewelleryItem,
} from '../../shared/types.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err: any = new Error(
      'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets to enable Aurelia Intelligence.'
    );
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function mapGeminiError(error: any): Error {
  const message = error?.message || String(error);
  const status = error?.status || error?.statusCode;
  if (status === 403 || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    const err: any = new Error(
      'Aurelia Intelligence could not authenticate with Gemini. Please verify GEMINI_API_KEY in Settings > Secrets.'
    );
    err.status = 503;
    return err;
  }
  if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
    const err: any = new Error('Gemini API quota reached. Please try again shortly.');
    err.status = 429;
    return err;
  }
  const err: any = new Error(message || 'Unable to reach Aurelia Intelligence right now.');
  err.status = typeof status === 'number' && status >= 400 && status < 600 ? status : 502;
  return err;
}

/**
 * Use Gemini Interactions API to convert natural language customer queries
 * into structured, schema-validated inventory search filters.
 * Gemini never invents designs, Design IDs, availability, or prices.
 */
export async function parseNaturalLanguageDiscovery(query: string): Promise<AiParsedFilters> {
  const ai = getGeminiClient();

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: query,
      system_instruction:
        'You are AURELIA Intelligence, a luxury jewellery search parser. Convert the customer request into structured search filters for a real inventory database. Allowed materials: Gold, Silver, Platinum, Diamond. Allowed categories: Rings, Chains, Necklaces, Earrings, Bangles, Bracelets, Pendants, Mangalsutra, Anklets, Other. Never invent products, prices, or Design IDs. Keep summary concise and refined (1 short sentence).',
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            material: {
              type: 'string',
              enum: ['Gold', 'Silver', 'Platinum', 'Diamond'],
            },
            category: {
              type: 'string',
              enum: [
                'Rings',
                'Chains',
                'Necklaces',
                'Earrings',
                'Bangles',
                'Bracelets',
                'Pendants',
                'Mangalsutra',
                'Anklets',
                'Other',
              ],
            },
            preferredWeight: { type: 'number' },
            minWeight: { type: 'number' },
            maxWeight: { type: 'number' },
            preferredCarat: { type: 'number' },
            minCarat: { type: 'number' },
            maxCarat: { type: 'number' },
            purity: { type: 'string' },
            keywords: {
              type: 'array',
              items: { type: 'string' },
            },
            summary: { type: 'string' },
          },
          required: ['summary'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new Error('Empty response received from Aurelia Intelligence.');
    }
    return JSON.parse(raw) as AiParsedFilters;
  } catch (err) {
    throw mapGeminiError(err);
  }
}

/**
 * Generate a concise curated recommendation note strictly grounded in
 * actual available jewellery designs retrieved from the database.
 */
export async function generateGroundedRecommendation(
  query: string,
  matches: JewelleryItem[]
): Promise<string> {
  const ai = getGeminiClient();

  const catalogSnapshot = matches.slice(0, 6).map((item) => ({
    designId: item.designId,
    name: item.name,
    material: item.material,
    category: item.category,
    purity: item.purity,
    netMetalWeightGrams: item.netMetalWeightGrams,
    diamondCarat: item.diamondDetails?.carat,
    tags: item.tags,
  }));

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: JSON.stringify({ customerRequest: query, availableDatabaseMatches: catalogSnapshot }),
      system_instruction:
        'You are AURELIA Intelligence, a private jewellery curator. Write a polished 2-3 sentence recommendation referencing ONLY the exact designs and Design IDs provided in availableDatabaseMatches. NEVER invent prices, stock counts, or new Design IDs. If availableDatabaseMatches is empty, suggest relaxing the weight or category filter.',
      store: false,
      generation_config: { thinking_level: 'low' },
    });

    return interaction.output_text?.trim() ?? '';
  } catch (err) {
    throw mapGeminiError(err);
  }
}

/**
 * Answer administrator inventory and business questions strictly using
 * authorized aggregated analytics supplied from the database.
 */
export async function generateAdminBusinessInsights(
  question: string,
  analytics: DashboardAnalytics,
  currencyCode: string
): Promise<string> {
  const ai = getGeminiClient();

  const safeAggregate = {
    currency: currencyCode,
    summary: analytics.summary,
    materialDistribution: analytics.materialDistribution,
    categoryDistribution: analytics.categoryDistribution,
    stockAvailability: analytics.stockAvailability,
    monthlyAdditions: analytics.monthlyAdditions,
    lowStockDesigns: analytics.lowStockItems.map((i) => ({
      designId: i.designId,
      name: i.name,
      material: i.material,
      category: i.category,
      quantity: i.quantity,
    })),
    ratesLastUpdated: analytics.ratesLastUpdated,
  };

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: JSON.stringify({
        adminQuestion: question,
        authorizedInventorySnapshot: safeAggregate,
      }),
      system_instruction:
        'You are AURELIA Intelligence, an executive retail inventory analyst for a fine jewellery house. Answer the administrator question clearly in concise prose with short bullet points where helpful, strictly using ONLY the exact numbers in authorizedInventorySnapshot. Do not fabricate financial metrics, forecast sales, or claim to modify inventory or metal rates. Distinguish analytical suggestions from actual recorded figures.',
      store: false,
      generation_config: { thinking_level: 'medium' },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      throw new Error('Empty insight response received from Aurelia Intelligence.');
    }
    return text;
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export interface ParsedReceiptOcr {
  vendorName?: string;
  date?: string;
  invoiceNumber?: string;
  subtotalAmount?: number;
  gstAmount?: number;
  totalAmount?: number;
  category?: string;
  description?: string;
}

/**
 * Extract structured bill/expense fields from an uploaded receipt image
 * using Gemini multimodal input. Never invents data; returns extracted fields only.
 */
export async function parseReceiptWithOcr(
  base64Image: string,
  mimeType: string
): Promise<ParsedReceiptOcr> {
  const ai = getGeminiClient();

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: base64Image,
        },
        {
          type: 'text',
          text: 'Extract vendorName, date (YYYY-MM-DD), invoiceNumber, subtotalAmount (number), gstAmount (number), totalAmount (number), best matching category (Showroom Rent, Salaries & Wages, Electricity & Utilities, Hallmark & Assay Fees, Packaging & Security, Marketing & Promotion, Bank & UPI Charges, Miscellaneous Expenses), and a brief 1-line description from this receipt or invoice image. Leave missing values omitted.',
        },
      ],
      system_instruction:
        'You are an accurate OCR receipt extraction engine for an Indian jewellery business. Read only what is visible on the document. Return valid JSON matching the requested schema.',
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            vendorName: { type: 'string' },
            date: { type: 'string' },
            invoiceNumber: { type: 'string' },
            subtotalAmount: { type: 'number' },
            gstAmount: { type: 'number' },
            totalAmount: { type: 'number' },
            category: { type: 'string' },
            description: { type: 'string' },
          },
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('Could not read fields from the uploaded receipt.');
    return JSON.parse(raw) as ParsedReceiptOcr;
  } catch (err) {
    throw mapGeminiError(err);
  }
}
