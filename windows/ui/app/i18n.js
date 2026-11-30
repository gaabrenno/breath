// Textos novos do Windows (pt-BR). Os do núcleo ficam em linux/text.js.
export const MESSAGES = {
    'pt-BR': {
        'menu.refresh': 'Atualizar agora',
        'menu.usage': 'Abrir uso no claude.ai',
        'menu.pin': 'Fixar na barra…',
        'menu.quit': 'Sair',
        'pin.title': 'Breath',
        'pin.body': 'Fixe os anéis na barra para vê-los sempre. Ligue "Breath · Sessão" e "Breath · Semana".',
        'pin.now': 'Fixar agora',
        'pin.later': 'Depois',
        'pin.never': 'Não mostrar de novo',
        'ring.session': 'Breath · Sessão',
        'ring.weekly': 'Breath · Semana',
        'panel.login': 'Faça login no Claude Code para ver seus limites.',
        'update.done': 'Breath atualizado para a versão {version}',
    },
};

const LOCALE = 'pt-BR';

/**
 * Texto da chave, trocando `{nome}` por `vars.nome`. Chave ausente devolve a própria chave.
 * @param {string} key
 * @param {Record<string, unknown>} [vars]
 */
export function t(key, vars = {}) {
    const msg = MESSAGES[LOCALE][key];
    if (msg === undefined)
        return key;
    return msg.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}
