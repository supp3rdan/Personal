# Personal — Treino ABC

PWA de treino de musculação que funciona offline desde a primeira visita, com registro por série, evolução de cargas, treinos personalizados e timer de descanso.

Tem perfis **Masculino** e **Feminino** e foi feito para usar com uma mão na academia: dark mode e botões grandes.

## Demonstração

🔗 **Versão online:** [supp3rdan.github.io/Personal](https://supp3rdan.github.io/Personal/) (abre direto, sem cadastro)

| Seus treinos | Treino A | Evolução | Biblioteca |
|---|---|---|---|
| ![Tela inicial com os treinos A, B e C e o próximo treino destacado](docs/screenshots/treinos.png) | ![Treino A com carga e repetições de cada série e sugestão de aumento de carga](docs/screenshots/treino-a.png) | ![Recordes e gráfico da carga do supino ao longo das semanas](docs/screenshots/evolucao.png) | ![Biblioteca com busca e filtros de exercícios](docs/screenshots/biblioteca.png) |

<sub>Prints com dados fictícios.</sub>

## Funcionalidades

- **Navegação simples**: tela inicial com os treinos em cards (próximo treino destacado, duração estimada e progresso), abas Treinos · Biblioteca · Nutrição · Histórico e "voltar" do celular funcionando.
- **Perfis Masculino/Feminino** com divisões A/B/C diferentes e cor de destaque própria (ciano / coral).
- **Nível de experiência** (Iniciante, Intermediário, Avançado) ajusta séries e repetições automaticamente.
- **Cards de exercício** com músculos, prescrição (séries × reps, descanso), cadência e dica de segurança.
- **Registro por série**: carga e repetições de cada série, com a última vez como sugestão. Só entra no histórico a série marcada.
- **Sugestão de carga**: quando você completa o topo da faixa de repetições em todas as séries, o app sugere subir o peso.
- **Evolução**: recordes, gráfico de carga, 1RM estimada, volume e repetições por exercício.
- **Treinos próprios**: crie, renomeie, reordene e exclua treinos (de 1 a 7 por perfil) e edite os exercícios de cada um. Dá para voltar à divisão original quando quiser.
- **Timer de descanso** flutuante (45/60/90/120 s, +15 s, pausar), que inicia sozinho ao marcar uma série e avisa com som, vibração e flash. O tempo é calculado por horário, então continua certo com o app em segundo plano; o aviso, porém, pode atrasar se a tela estiver bloqueada.
- **Trocar exercício** por uma alternativa (aparelho ocupado), com opção de restaurar o original.
- **Adicionar exercícios ao treino**: qualquer exercício da Biblioteca pode entrar em qualquer treino.
- **Filtros combinados**: 14 grupos musculares (incluindo trapézio, antebraço, lombar e adutores), equipamento e busca por nome sem acento.
- **Biblioteca**: 139 exercícios do app + 541 do free-exercise-db quando houver internet, com nomes em português. Nos do free-exercise-db, o passo a passo em português é uma orientação geral do tipo de movimento; o texto detalhado original, em inglês, continua disponível.
- **Nutrição**: calculadora de calorias, proteína, carboidrato, gordura, água e fibras a partir de sexo, idade, peso, altura, atividade e objetivo; versões onívora, vegetariana e vegana (com restrições sem lactose e sem glúten), exemplo de dia, fontes de proteína, nutrientes de atenção para vegetarianos/veganos e dicas para o dia de treino. Não calcula déficit para menores de 18 anos nem para IMC abaixo de 18,5.
- **Histórico** completo, sem limite de treinos, sugestão do próximo treino e backup em JSON (a importação valida o arquivo e pede confirmação).
- **Offline**: o app inteiro é salvo na primeira visita. As fotos dos exercícios aparecem offline depois de vistas uma vez, e o catálogo extra precisa ser carregado uma vez com internet.
- Mantém a tela ligada durante o treino (Wake Lock API, quando suportada).

## Stack

| Parte | Tecnologia |
|---|---|
| Interface | React 18, Tailwind CSS 3 e lucide-react |
| Estado e dados | `useReducer` + Context, salvos no `localStorage` (sem backend e sem cadastro) |
| Offline | Service worker próprio, com a lista de arquivos gerada no build |
| Build e testes | Vite 5 e Vitest 3 |
| Publicação | GitHub Actions + GitHub Pages |

## Rodar

```bash
npm install
npm run dev       # desenvolvimento
npm test          # regras de registro, evolução, migração e backup
npm run build     # gera a pasta dist/ e a lista de arquivos do modo offline
npm run preview   # serve o build (o service worker só roda no build)
```

## Publicação

O app é publicado no GitHub Pages a cada push na `main`, se os testes passarem (workflow em `.github/workflows/deploy.yml`):
https://supp3rdan.github.io/Personal/

## Estrutura

```
src/
  data/exercises.json      catálogo local (fonte da verdade, funciona offline)
  data/workouts.js         divisões A/B/C padrão por perfil
  data/traducao.json       nomes e orientações em português do free-exercise-db
  services/media.js        todo acesso a APIs externas (trocar de API = mexer só aqui)
  state/estado.js          formato dos dados, migração, validação, backup e reducer (sem React)
  state/store.jsx          Context e persistência no localStorage
  state/timer.jsx          timer de descanso
  lib/                     evolução e sugestão de carga, prescrição por nível, nutrição, traduções, hooks
  components/              telas e componentes
public/sw.js               service worker (offline + cache de imagens); vite.config.js preenche a lista de arquivos
tests/                     testes das regras de treino, evolução, migração e backup
docs/PROMPT.md             especificação da primeira versão do app
```

## Mídia

1. **free-exercise-db** (domínio público): imagens de início/fim alternando a cada 1 s.
2. **ExerciseDB V1** (opcional, desligável nos ajustes): tenta um GIF animado na tela de detalhes.
3. **Placeholder local** quando não há internet.

Requisições com timeout, catálogo em cache por 7 dias e imagens guardadas pelo service worker depois da primeira visualização.

## Dados salvos

Tudo fica no `localStorage` do navegador, com chaves `abc:v2:*`. Os dados do formato anterior (`abc:v1:*`) são convertidos na primeira abertura e continuam guardados. Use **Ajustes → Exportar** para fazer backup.

> Este app não substitui a orientação de um profissional de Educação Física.

## Licença

Distribuído sob a licença MIT. Veja [`LICENSE`](LICENSE).
