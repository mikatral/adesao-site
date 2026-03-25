import type { Colaborador } from '@/types/domain';
import { formatCPF, maskDateBR } from '@/lib/validation';

type ColaboradorFormProps = {
  index: number;
  colaborador: Colaborador;
  podeRemover: boolean;
  cpfInvalido: boolean;
  dataInvalida: boolean;
  onChange: (index: number, campo: keyof Colaborador, valor: string) => void;
  onRemove: (index: number) => void;
};

export function ColaboradorForm({
  index,
  colaborador,
  podeRemover,
  cpfInvalido,
  dataInvalida,
  onChange,
  onRemove,
}: ColaboradorFormProps) {
  return (
    <div className="adesao-card adesao-card-inner">
      <div className="adesao-grid-2">
        <label>
          Nome*
          <input
            value={colaborador.nome}
            onChange={(event) => onChange(index, 'nome', event.target.value)}
          />
        </label>

        <label>
          CPF*
          <input
            value={colaborador.cpf}
            onChange={(event) => onChange(index, 'cpf', formatCPF(event.target.value))}
            placeholder="000.000.000-00"
            maxLength={14}
          />
          {cpfInvalido && <span className="error-tip">CPF invalido</span>}
        </label>

        <label>
          Data de Nascimento* (dd/mm/aaaa)
          <input
            value={colaborador.dataNascimento}
            onChange={(event) => onChange(index, 'dataNascimento', maskDateBR(event.target.value))}
            placeholder="01/02/1990"
            inputMode="numeric"
            maxLength={10}
          />
          {dataInvalida && <span className="error-tip">Data invalida (use dd/mm/aaaa)</span>}
        </label>

        <label>
          Nome da Mae
          <input
            value={colaborador.nomeMae}
            onChange={(event) => onChange(index, 'nomeMae', event.target.value)}
          />
        </label>
      </div>

      <div className="adesao-actions adesao-actions-compact">
        {podeRemover && (
          <button onClick={() => onRemove(index)} className="secondary">
            Remover
          </button>
        )}
      </div>
    </div>
  );
}
