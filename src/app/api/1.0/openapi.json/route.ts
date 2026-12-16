import { NextResponse } from "next/server"

export const dynamic = "force-static"

const listParams = [
  {
    name: "limit",
    in: "query",
    schema: { type: "integer", default: 200, maximum: 1000 },
    description: "Maximální počet záznamů v jedné odpovědi.",
  },
  {
    name: "cursor",
    in: "query",
    schema: { type: "integer" },
    description: "ID posledního záznamu z předchozí stránky (viz nextCursor).",
  },
  {
    name: "from",
    in: "query",
    schema: { type: "string", format: "date-time" },
    description: "Dolní hranice rozhodného data (podle typu záznamu).",
  },
  {
    name: "to",
    in: "query",
    schema: { type: "string", format: "date-time" },
    description: "Horní hranice rozhodného data (podle typu záznamu).",
  },
  {
    name: "since",
    in: "query",
    schema: { type: "string", format: "date-time" },
    description: "Vrátí jen záznamy změněné od tohoto data (updatedAt).",
  },
  {
    name: "includeDeleted",
    in: "query",
    schema: { type: "boolean", default: false },
    description: "Zahrnout i smazané (zrušené) záznamy.",
  },
]

const envelopeErrorSchema = {
  type: "object",
  properties: {
    id: { type: "string", example: "<a1b2c3d4@onboarding.kitt6.cz>" },
    status: { type: "string", example: "err" },
    result: {
      type: "object",
      properties: {
        code: { type: "integer", example: 403 },
        text: {
          type: "string",
          example: "forbidden: valid api token required",
        },
      },
    },
  },
}

const listResponses = {
  "200": {
    description: "Seznam záznamů.",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            id: { type: "string", example: "<a1b2c3d4@onboarding.kitt6.cz>" },
            status: { type: "string", example: "ok" },
            result: {
              type: "object",
              properties: {
                code: { type: "integer", example: 200 },
                text: { type: "string", example: "ok" },
              },
            },
            data: { type: "array", items: { type: "object" } },
            nextCursor: { type: "integer", nullable: true },
          },
        },
      },
    },
  },
  "400": {
    description: "Neplatné parametry požadavku.",
    content: { "application/json": { schema: envelopeErrorSchema } },
  },
  "403": {
    description: "Chybějící, neplatný nebo zrušený token.",
    content: { "application/json": { schema: envelopeErrorSchema } },
  },
}

const detailResponses = {
  "200": {
    description: "Detail záznamu.",
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: {
            id: { type: "string", example: "<a1b2c3d4@onboarding.kitt6.cz>" },
            status: { type: "string", example: "ok" },
            result: {
              type: "object",
              properties: {
                code: { type: "integer", example: 200 },
                text: { type: "string", example: "ok" },
              },
            },
            data: { type: "object" },
          },
        },
      },
    },
  },
  "400": {
    description: "Neplatné id.",
    content: { "application/json": { schema: envelopeErrorSchema } },
  },
  "403": {
    description: "Chybějící, neplatný nebo zrušený token.",
    content: { "application/json": { schema: envelopeErrorSchema } },
  },
  "404": {
    description: "Záznam s tímto id neexistuje (odpověď nemá klíč data).",
    content: { "application/json": { schema: envelopeErrorSchema } },
  },
}

const idPathParam = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "integer" },
  description: "Číselné ID záznamu.",
}

const spec = {
  openapi: "3.0.3",
  info: {
    title: "Onboarding/Offboarding reporty – API",
    version: "1.0.0",
    description:
      "Čtecí API nad daty nástupů, odchodů a zaměstnaneckých změn. Určeno pro interní reporting (zejména IT). Autorizace osobním API tokenem.",
  },
  servers: [{ url: "/" }],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        description:
          "Osobní API token vygenerovaný administrátorem v appce (Administrace → API tokeny). Lze poslat i v hlavičce x-api-key.",
      },
    },
  },
  paths: {
    "/api/1.0/nastupy/list": {
      get: {
        summary: "Seznam nástupů",
        tags: ["Nástupy"],
        parameters: [
          ...listParams,
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["NEW", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
            },
          },
        ],
        responses: listResponses,
      },
    },
    "/api/1.0/nastupy/detail/{id}": {
      get: {
        summary: "Detail nástupu",
        tags: ["Nástupy"],
        parameters: [idPathParam],
        responses: detailResponses,
      },
    },
    "/api/1.0/odchody/list": {
      get: {
        summary: "Seznam odchodů",
        tags: ["Odchody"],
        parameters: [
          ...listParams,
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["NEW", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
            },
          },
        ],
        responses: listResponses,
      },
    },
    "/api/1.0/odchody/detail/{id}": {
      get: {
        summary: "Detail odchodu",
        tags: ["Odchody"],
        parameters: [idPathParam],
        responses: detailResponses,
      },
    },
    "/api/1.0/zmeny/list": {
      get: {
        summary: "Seznam zaměstnaneckých změn",
        tags: ["Zaměstnanecké změny"],
        parameters: [
          ...listParams,
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["DRAFT", "APPLIED", "CANCELLED"] },
          },
          {
            name: "type",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "POSITION",
                "NAME",
                "NAME_AND_POSITION",
                "MATERNITY_LEAVE",
                "RETURN_FROM_MATERNITY_LEAVE",
              ],
            },
          },
        ],
        responses: listResponses,
      },
    },
    "/api/1.0/zmeny/detail/{id}": {
      get: {
        summary: "Detail zaměstnanecké změny",
        tags: ["Zaměstnanecké změny"],
        parameters: [idPathParam],
        responses: detailResponses,
      },
    },
  },
}

export async function GET() {
  return NextResponse.json(spec)
}
