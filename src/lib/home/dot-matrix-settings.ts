import { z } from "zod"
import { isMatrixPet, type MatrixPet } from "@/lib/home/matrix-pets"

const MAX_TEXT_LENGTH = 80
const hexColor = /^#[0-9a-f]{6}$/i

export const dotMatrixFields = {
  topComponent: z.enum(["none", "dot-matrix"]),
  content: z.enum(["time", "text", "pet", "breathing"]),
  text: z.string().max(MAX_TEXT_LENGTH),
  pet: z.custom<MatrixPet>(isMatrixPet),
  color: z.string().regex(hexColor),
}

export type TopComponent = z.infer<typeof dotMatrixFields.topComponent>
export type MatrixContent = z.infer<typeof dotMatrixFields.content>

export function isDotMatrixColor(value: unknown): value is string {
  return typeof value === "string" && hexColor.test(value)
}

export function sanitizeDotMatrixText(text: string) {
  return text.replace(/[^\x20-\x7e]/g, "").slice(0, MAX_TEXT_LENGTH)
}

export function sanitizeDotMatrixSettings(
  saved: Partial<Record<keyof typeof dotMatrixFields, unknown>> | null
) {
  return {
    topComponent:
      dotMatrixFields.topComponent.safeParse(saved?.topComponent).data ??
      "dot-matrix",
    content: dotMatrixFields.content.safeParse(saved?.content).data ?? "time",
    text:
      typeof saved?.text === "string"
        ? sanitizeDotMatrixText(saved.text)
        : "HELLO WORLD",
    color: isDotMatrixColor(saved?.color) ? saved.color : "#3478f6",
    pet: isMatrixPet(saved?.pet) ? saved.pet : "cat",
  }
}
