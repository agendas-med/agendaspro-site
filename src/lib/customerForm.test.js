import { describe, it, expect } from 'vitest'
import { validateCustomer } from './customerForm.js'

const base = { name: 'Ana Souza', phone: '(11) 91234-5678', email: '', cpf: '', consent: true }

describe('validateCustomer', () => {
  it('formulário válido sem CPF visível não gera erro', () => {
    const errs = validateCustomer(base, { cpfVisible: false })
    expect(Object.values(errs).every((m) => m === '')).toBe(true)
  })

  it('CPF inválido preenchido antes e depois ocultado (serviço gratuito) não bloqueia o envio', () => {
    const form = { ...base, cpf: '123.456.789-00' }
    expect(validateCustomer(form, { cpfVisible: false }).cpf).toBe('')
  })

  it('CPF inválido com o campo visível (serviço com sinal) mostra o erro no campo', () => {
    const form = { ...base, cpf: '123.456.789-00' }
    expect(validateCustomer(form, { cpfVisible: true }).cpf).toMatch(/CPF inválido/)
  })

  it('CPF válido visível passa e CPF vazio é opcional', () => {
    expect(validateCustomer({ ...base, cpf: '529.982.247-25' }, { cpfVisible: true }).cpf).toBe('')
    expect(validateCustomer({ ...base, cpf: '' }, { cpfVisible: true }).cpf).toBe('')
  })

  it('demais regras continuam valendo', () => {
    const errs = validateCustomer({ name: 'A', phone: '123', email: 'x@', consent: false }, { cpfVisible: false })
    expect(errs.name).toMatch(/nome/)
    expect(errs.phone).toMatch(/WhatsApp/)
    expect(errs.email).toMatch(/E-mail/)
    expect(errs.consent).toMatch(/concordar/)
  })
})
