// Identidade leve de cada nicho: usada em rotas (sitemap, prerender), menus, rodapé, formulários e chat.
// O conteúdo completo da landing fica em niches.js e só entra no pacote da página /para/:nicho (carregada sob demanda).
// Manter a mesma ordem e os mesmos slugs de niches.js.
export const nicheIndex = [
  { slug: 'clinicas', name: 'Clínicas', short: 'Clínicas e consultórios', icon: 'heart' },
  { slug: 'estetica', name: 'Estética', short: 'Estética e bem-estar', icon: 'sparkles' },
  { slug: 'barbearia', name: 'Barbearias', short: 'Barbearias e salões', icon: 'scissors' },
  { slug: 'saloes', name: 'Salões de beleza', short: 'Salões de beleza', icon: 'scissors' },
  { slug: 'odontologia', name: 'Odontologia', short: 'Consultórios odontológicos', icon: 'tooth' },
  { slug: 'psicologia', name: 'Psicologia', short: 'Psicólogos e terapeutas', icon: 'chat' },
  { slug: 'pet', name: 'Pet shops e veterinárias', short: 'Pet shops e veterinárias', icon: 'paw' },
  { slug: 'fisioterapia', name: 'Fisioterapia', short: 'Fisioterapia e reabilitação', icon: 'activity' },
]
