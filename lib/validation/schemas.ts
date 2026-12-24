import { z } from "zod";

export const clientSchema = z.object({
  type: z.enum(["individual", "company"]).default("individual"),
  name: z
    .string()
    .trim()
    .min(2, "Le nom du client doit contenir au moins 2 caractères.")
    .max(120, "Le nom du client ne peut pas dépasser 120 caractères."),
  contactName: z.string().trim().max(120).optional().default(""),
  email: z
    .string()
    .trim()
    .email("Veuillez saisir une adresse email valide.")
    .or(z.literal("")),
  phone: z.string().trim().max(40).optional().default(""),
  address: z.string().trim().max(240).optional().default(""),
});

export const productSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Le nom du produit ou de la prestation est obligatoire.")
    .max(180, "La description ne peut pas dépasser 180 caractères."),
  lastUnitPrice: z
    .number()
    .int("Le prix unitaire doit être un entier.")
    .min(0, "Le prix unitaire ne peut pas être négatif."),
  unit: z.string().trim().min(1, "L'unité est requise.").max(30),
});

export const invoiceLineSchema = z.object({
  id: z.string().min(1),
  description: z
    .string()
    .trim()
    .min(1, "La description de la ligne est obligatoire."),
  quantity: z
    .number()
    .positive("La quantité doit être supérieure à 0.")
    .max(1_000_000, "Quantité trop élevée."),
  unitPrice: z
    .number()
    .int("Le prix unitaire doit être un entier.")
    .min(0, "Le prix unitaire ne peut pas être négatif."),
});

export const invoiceSchema = z
  .object({
    clientId: z.string().min(1, "Veuillez sélectionner un client."),
    issueDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date d'émission invalide."),
    dueDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date d'échéance invalide."),
    taxRate: z.number().min(0).max(100),
    discountType: z.enum(["none", "percent", "fixed"]).default("none"),
    discountValue: z.number().min(0).default(0),
    items: z
      .array(invoiceLineSchema)
      .min(1, "Ajoutez au moins une ligne de produit ou prestation."),
    notes: z.string().max(1000).optional().default(""),
  })
  .refine((data) => data.dueDate >= data.issueDate, {
    message: "La date d'échéance doit être postérieure ou égale à la date d'émission.",
    path: ["dueDate"],
  })
  .refine(
    (data) => data.discountType !== "percent" || data.discountValue <= 100,
    {
      message: "La remise en pourcentage ne peut pas dépasser 100 %.",
      path: ["discountValue"],
    }
  );

export const paymentSchema = z.object({
  amount: z
    .number()
    .int("Le montant doit être un entier.")
    .positive("Le montant du paiement doit être supérieur à 0."),
  method: z.enum([
    "Wave",
    "Orange Money",
    "Free Money",
    "Espèces",
    "Virement bancaire",
    "Chèque",
  ]),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de paiement invalide."),
  note: z.string().trim().max(240).optional().default(""),
});

export const companySettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "La raison sociale doit contenir au moins 2 caractères.")
    .max(120),
  legalForm: z.string().trim().max(40),
  email: z
    .string()
    .trim()
    .email("Adresse email professionnelle invalide.")
    .or(z.literal("")),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(240),
  city: z.string().trim().max(80),
  country: z.string().trim().max(80),
  currency: z.string().trim().length(3, "Code devise ISO 4217 invalide."),
  taxIdLabel: z.string().trim().max(30),
  taxId: z.string().trim().max(60),
  rccm: z.string().trim().max(60),
  invoicePrefix: z
    .string()
    .trim()
    .min(1, "Le préfixe est obligatoire.")
    .max(8, "Maximum 8 caractères."),
  defaultTaxRate: z.number().min(0).max(30),
  defaultPaymentTermsDays: z.number().int().min(0).max(365),
});
