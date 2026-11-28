# Pomodoro Timer

Um cronômetro Pomodoro em português para organizar períodos de foco e pausas, acompanhar metas e guardar o histórico no navegador.

## Recursos

- Durações configuráveis para foco, pausa curta e pausa longa (de 1 a 120 minutos).
- Campo para registrar a tarefa da sessão.
- Pausar, retomar e reiniciar o cronômetro.
- Histórico local das sessões concluídas, com resumos diário e dos últimos sete dias.
- Meta diária de sessões de foco.
- Tema escuro e claro.
- Alerta sonoro e notificações opcionais ao fim de cada intervalo.
- Atalhos: `Espaço` para iniciar/pausar/retomar, `R` para reiniciar, `1` para foco, `2` para pausa curta e `3` para pausa longa.
- Preferências e histórico salvos localmente no navegador, sem conta.

## Requisitos

- Node.js 18 ou superior
- npm

## Executar localmente

```bash
npm install
npm run dev
```

Para gerar a versão de produção: `npm run build`. Para revisar o código: `npm run lint`.

As notificações do navegador são opcionais e pedem permissão apenas quando ativadas. O histórico e as preferências permanecem no armazenamento local do navegador usado.
