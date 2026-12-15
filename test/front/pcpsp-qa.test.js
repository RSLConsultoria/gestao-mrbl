import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// QA do PCP (15/12/2026). src/app/pcpsp.js é gerado a partir do protótipo: estes testes barram a publicação
// se a geração trouxer de volta o que o QA tirou.
const src = fs.readFileSync(path.join(process.cwd(), 'src/app/pcpsp.js'), 'utf8');
describe('PCP: correções do QA continuam no arquivo gerado', () => {
  it('"Assessorias perto de desabastecer" não completa com assessorias e datas simuladas', () => {
    expect(src).not.toMatch(/FACP_DSB_SIM/);
    expect(src).not.toMatch(/sim:\s*1\s*\}/);
  });
  it('textos: singular/plural no título e sem o nome antigo "Facções" ao excluir', () => {
    expect(src).not.toMatch(/excluído de Facções/);
    expect(src).toMatch(/atr\.length === 1 \? ' atrasado' : ' atrasados'/);
  });
});
