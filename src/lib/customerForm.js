// Validação dos dados do cliente na etapa "Seus dados" do agendamento público. Função pura (testável).
import { isValidWhatsappBR } from './phone.js'
import { isValidCpf } from './cpf.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * @param {{name:string, phone:string, email?:string, cpf?:string, consent:boolean}} form
 * @param {{cpfVisible:boolean}} opts CPF só existe no formulário (e só é validado) quando há sinal via Pix.
 * @returns {{name:string, phone:string, email:string, cpf:string, consent:string}} mensagem por campo ('' = válido)
 */
export function validateCustomer(form, { cpfVisible }) {
  return {
    name: form.name.trim().length >= 2 ? '' : 'Informe o seu nome.',
    phone: isValidWhatsappBR(form.phone) ? '' : 'Informe um WhatsApp válido com DDD.',
    email: !form.email || EMAIL_RE.test(form.email.trim()) ? '' : 'E-mail inválido. Corrija ou deixe em branco.',
    cpf: !cpfVisible || !form.cpf || isValidCpf(form.cpf) ? '' : 'CPF inválido. Confira os números ou deixe em branco.',
    consent: form.consent ? '' : 'Para agendar é preciso concordar com o tratamento dos dados.',
  }
}
