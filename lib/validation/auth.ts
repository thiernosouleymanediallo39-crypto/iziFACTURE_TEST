import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Veuillez saisir votre adresse email.")
    .email("Veuillez saisir une adresse email valide."),
  password: z
    .string()
    .min(1, "Veuillez saisir votre mot de passe."),
});

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Votre nom complet doit contenir au moins 2 caractères.")
      .max(120, "Votre nom complet ne peut pas dépasser 120 caractères."),
    email: z
      .string()
      .trim()
      .min(1, "Veuillez saisir votre adresse email.")
      .email("Veuillez saisir une adresse email valide."),
    password: z
      .string()
      .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
      .max(128, "Le mot de passe ne peut pas dépasser 128 caractères."),
    confirmPassword: z
      .string()
      .min(1, "Veuillez confirmer votre mot de passe."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Les mots de passe ne correspondent pas.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Veuillez saisir votre adresse email.")
    .email("Veuillez saisir une adresse email valide."),
});

export const verifyRecoveryOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Veuillez saisir votre adresse email.")
    .email("Veuillez saisir une adresse email valide."),
  code: z
    .string()
    .trim()
    .regex(
      /^\d{6,8}$/,
      "Veuillez saisir le code numérique reçu par email (6 à 8 chiffres)."
    ),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Le nouveau mot de passe doit contenir au moins 8 caractères.")
      .max(128, "Le mot de passe ne peut pas dépasser 128 caractères."),
    confirmPassword: z
      .string()
      .min(1, "Veuillez confirmer le nouveau mot de passe."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Les mots de passe ne correspondent pas.",
    path: ["confirmPassword"],
  });
