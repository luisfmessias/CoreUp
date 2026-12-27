import { z } from "zod";
import { avatarLetterMax, backgrounds, readAvatar, type AvatarConfig } from "@/lib/avatar";
import { brazilianStates, normalizeCref } from "@/lib/professional";
import { emailPattern, limits, namePattern, passwordRuleMessage, rangeMessage, strongPasswordPattern } from "@/lib/limits";

const emailSchema = z
  .string()
  .trim()
  .max(limits.email.max, "Informe um e-mail válido.")
  .regex(emailPattern, "Informe um e-mail válido.")
  .transform((email) => email.toLowerCase());

const passwordSchema = z
  .string()
  .max(limits.password.max, `A senha pode ter no máximo ${limits.password.max} caracteres.`)
  .regex(strongPasswordPattern, passwordRuleMessage);

const nameSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(limits.name.min, "Informe seu nome.")
      .max(limits.name.max, `O nome pode ter no máximo ${limits.name.max} caracteres.`)
      .regex(namePattern, "Use apenas letras no nome.")
  );

const ranged = (label: string, range: { min: number; max: number }, unit = "") =>
  z.number().min(range.min, rangeMessage(label, range, unit)).max(range.max, rangeMessage(label, range, unit));

// O cadastro nunca cria ADMIN: essa conta só nasce pelo script admin:create.
const accountTypeSchema = z.enum(["USER", "PROFESSIONAL"]);

export const professionalProfileSchema = z.object({
  crefNumber: z
    .string()
    .trim()
    .transform((value, context) => {
      const normalized = normalizeCref(value);

      if (!normalized) {
        context.addIssue({ code: "custom", message: "Informe o CREF com número e categoria, por exemplo 012345-G." });
        return z.NEVER;
      }

      return normalized;
    }),
  crefState: z.enum(brazilianStates, { error: "Selecione a UF do registro CREF." }),
  specialty: z
    .string()
    .trim()
    .min(limits.specialty.min, "Informe sua especialidade ou área de atuação.")
    .max(limits.specialty.max, `A especialidade pode ter no máximo ${limits.specialty.max} caracteres.`),
  education: z
    .string()
    .trim()
    .min(limits.education.min, "Informe sua formação acadêmica.")
    .max(limits.education.max, `A formação pode ter no máximo ${limits.education.max} caracteres.`)
});

export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    heightCm: ranged("A altura", limits.heightCm, "cm").optional(),
    weightKg: ranged("O peso", limits.weightKg, "kg").optional(),
    acceptPrivacy: z.literal(true, { error: "Aceite a Política de Privacidade para criar a conta." }),
    accountType: accountTypeSchema.default("USER"),
    professional: professionalProfileSchema.optional()
  })
  .superRefine((value, context) => {
    if (value.accountType !== "PROFESSIONAL") {
      return;
    }

    if (!value.professional) {
      context.addIssue({ code: "custom", path: ["professional"], message: "Preencha os dados do registro profissional." });
    }

    if (value.name.split(/\s+/).length < 2) {
      context.addIssue({ code: "custom", path: ["name"], message: "Informe seu nome completo." });
    }
  });

const fullNameSchema = nameSchema.refine((value) => value.split(" ").length >= 2, "Informe seu nome completo.");

export const professionalRequestSchema = professionalProfileSchema.extend({ fullName: fullNameSchema });

export const approveRequestSchema = z.object({
  crefChecked: z.literal(true, { error: "Confirme que o CREF foi analisado e considerado válido." })
});

export const rejectRequestSchema = z.object({
  reason: z.string().trim().max(500).optional()
});

export const markNotificationsSchema = z.object({
  ids: z.array(z.string().min(1)).max(100).optional()
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Informe sua senha.").max(limits.password.max)
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Informe sua senha.").max(limits.password.max, "E-mail ou senha inválidos.")
});

const authTokenSchema = z.string().min(20, "Link inválido.").max(100, "Link inválido.");

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({ token: authTokenSchema, password: passwordSchema });

export const verifyEmailSchema = z.object({ token: authTokenSchema });

const reviewItemsSchema = z.array(z.string().trim().min(2).max(300)).max(10);

export const workoutReviewSchema = z.object({
  rating: z.number().int().min(1, "Escolha uma nota de 1 a 5.").max(5, "Escolha uma nota de 1 a 5."),
  comment: z.string().trim().min(10, "Escreva um comentário com pelo menos 10 caracteres.").max(1000),
  strengths: reviewItemsSchema.default([]),
  limitations: reviewItemsSchema.default([]),
  recommendations: reviewItemsSchema.default([])
});

export const workoutExerciseSchema = z.object({
  exerciseId: z.number().int().positive(),
  order: z.number().int().nonnegative().optional(),
  sets: z.number().int().min(limits.sets.min).max(limits.sets.max, rangeMessage("As séries", limits.sets)).optional(),
  reps: z.string().max(40).optional(),
  restSeconds: z
    .number()
    .int()
    .positive()
    .max(limits.restSeconds.max, rangeMessage("A pausa", limits.restSeconds, "segundos"))
    .optional(),
  loadKg: z.number().nonnegative().max(limits.loadKg.max, rangeMessage("A carga", limits.loadKg, "kg")).optional(),
  notes: z.string().max(500).optional()
});

export const workoutSchema = z.object({
  title: z.string().trim().min(limits.workoutTitle.min).max(limits.workoutTitle.max),
  weekday: z
    .enum(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"])
    .optional(),
  notes: z.string().max(1000).optional(),
  exercises: z.array(workoutExerciseSchema).default([])
});

export const workoutUpdateSchema = workoutSchema.partial().extend({
  durationMin: z.number().int().positive().max(limits.durationMin.max).optional(),
  exercises: z.array(workoutExerciseSchema).optional()
});

export const logSetSchema = z.object({
  exerciseId: z.number().int().positive(),
  setNumber: z.number().int().positive().max(50),
  reps: z.number().int().nonnegative().max(limits.reps.max, rangeMessage("As repetições", limits.reps)).optional(),
  loadKg: z.number().nonnegative().max(limits.loadKg.max, rangeMessage("A carga", limits.loadKg, "kg")).optional(),
  done: z.boolean().optional()
});

export const workoutLogSchema = z.object({
  workoutId: z.string().optional(),
  title: z.string().trim().max(120).optional(),
  performedAt: z.string().datetime().optional(),
  durationMin: z.number().int().positive().max(limits.durationMin.max).optional(),
  notes: z.string().max(1000).optional(),
  sets: z.array(logSetSchema).max(300).default([])
});

const invalidAvatar = "Avatar inválido.";
const backgroundIds = backgrounds.map((item) => item.id) as [AvatarConfig["background"], ...AvatarConfig["background"][]];

// As partes do boneco dependem do catalogo de imagens: readAvatar troca ids desconhecidos pelo padrao,
// entao so ids existentes chegam ao banco.
export const avatarSchema = z
  .object({
    mode: z.enum(["initial", "character"], invalidAvatar),
    letter: z
      .string()
      .trim()
      .regex(new RegExp(`^[\\p{L}\\p{N}]{0,${avatarLetterMax}}$`, "u"), `Use até ${avatarLetterMax} letras ou números.`),
    background: z.enum(backgroundIds, invalidAvatar),
    character: z.record(z.string().max(40), z.unknown(), invalidAvatar)
  })
  .transform((value) => readAvatar(value) as AvatarConfig);

export const profileUpdateSchema = z
  .object({
    name: nameSchema.optional(),
    heightCm: ranged("A altura", limits.heightCm, "cm").nullable().optional(),
    avatar: avatarSchema.nullable().optional()
  })
  .refine(
    (value) => value.name !== undefined || value.heightCm !== undefined || value.avatar !== undefined,
    "Nada para atualizar."
  );

export const bodyMetricSchema = z.object({
  weightKg: ranged("O peso", limits.weightKg, "kg").optional(),
  heightCm: ranged("A altura", limits.heightCm, "cm").optional(),
  bodyFat: ranged("O percentual de gordura", limits.bodyFat, "%").optional(),
  measuredAt: z.string().datetime().optional(),
  notes: z.string().max(1000).optional()
});

export const preferencesSchema = z.object({
  goal: z.enum(["hipertrofia", "forca", "emagrecimento", "saude"]),
  level: z.enum(["iniciante", "intermediario", "avancado"]),
  planPreset: z.enum([
    "ppl",
    "superiores-inferiores",
    "peito",
    "costas",
    "pernas",
    "full-body",
    "abc",
    "abcd",
    "abcde",
    "gluteos",
    "bracos",
    "funcional",
    "livre"
  ]),
  daysPerWeek: z.number().int().min(1).max(7),
  minutesPerSession: z.number().int().min(15).max(180),
  availableEquipment: z.array(z.string().max(40)).max(20),
  favoriteExerciseIds: z.array(z.number().int().positive()).max(200),
  loadMemory: z.enum(["workout", "exercise"]).optional(),
  weeklyGoal: z.number().int().min(1).max(7).optional()
});

export const planSchema = z.object({
  preferences: preferencesSchema,
  days: z
    .array(
      workoutSchema.extend({
        intensity: z.enum(["Leve", "Moderado", "Forte"]),
        durationMin: z.number().int().positive().optional(),
        exercises: z.array(workoutExerciseSchema).max(20)
      })
    )
    .max(7)
});
