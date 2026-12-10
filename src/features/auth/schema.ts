import { z } from 'zod'

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_HINT = `Mínimo de ${PASSWORD_MIN_LENGTH} caracteres e ao menos um caractere especial.`

export const emailSchema = z.email('E-mail inválido.')

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `A senha precisa de ao menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  .regex(/[^A-Za-z0-9]/, 'A senha precisa de ao menos um caractere especial.')

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Informe a senha.'),
})

export const signupSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'As senhas não conferem.',
    path: ['confirmPassword'],
  })

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'As senhas não conferem.',
    path: ['confirmPassword'],
  })

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Informe seu nome.').max(80, 'Nome muito longo.'),
})
