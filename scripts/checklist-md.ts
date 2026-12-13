import { CHECKLIST, STATUS_LABEL } from '../src/shared/checklist';
const icon = { done: '✅', demo: '🟡', planned: '🔵', regulatory: '⛔' } as const;
let md = `# FutureReady 360: development checklist\n\nGenerated from \`src/shared/checklist.ts\` (also shown in the app at #roadmap).\n\n`;
md += Object.entries(STATUS_LABEL).map(([k, v]) => `${icon[k as keyof typeof icon]} ${v}`).join('  \n') + '\n';
for (const a of CHECKLIST) { md += `\n## ${a.area}\n\n`; for (const [s, t, d] of a.items) md += `- ${icon[s]} **${t}**${d ? `: ${d}` : ''}\n`; }
process.stdout.write(md);
