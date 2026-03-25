import type { Colaborador } from '@/types/domain';
import { isValidCPF, isValidDateBR } from '@/lib/validation';
import { ColaboradorForm } from './ColaboradorForm';

type ColaboradorTableProps = {
  colaboradores: Colaborador[];
  podeAdicionar: boolean;
  tentouEnviar: boolean;
  todosCPFsValidos: boolean;
  onChange: (index: number, campo: keyof Colaborador, valor: string) => void;
  onRemove: (index: number) => void;
  onAdicionar: () => void;
};

export function ColaboradorTable({
  colaboradores,
  podeAdicionar,
  tentouEnviar,
  todosCPFsValidos,
  onChange,
  onRemove,
  onAdicionar,
}: ColaboradorTableProps) {
  return (
    <>
      {colaboradores.map((colaborador, index) => (
        <ColaboradorForm
          key={index}
          index={index}
          colaborador={colaborador}
          podeRemover={colaboradores.length > 1}
          cpfInvalido={Boolean(colaborador.cpf) && !isValidCPF(colaborador.cpf)}
          dataInvalida={Boolean(colaborador.dataNascimento) && !isValidDateBR(colaborador.dataNascimento)}
          onChange={onChange}
          onRemove={onRemove}
        />
      ))}

      <div className="adesao-actions adesao-actions-compact">
        <button onClick={onAdicionar} disabled={!podeAdicionar}>
          + Adicionar colaborador
        </button>
        {!podeAdicionar && (
          <p className="error small">
            Preencha todos os campos do colaborador atual (CPF valido e data em dd/mm/aaaa) para adicionar outro.
          </p>
        )}
      </div>

      {tentouEnviar && !todosCPFsValidos && (
        <p className="error">Corrija os CPFs invalidos para enviar.</p>
      )}
    </>
  );
}
