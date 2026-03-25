import type { Empresa } from '@/types/domain';
import { isValidPhoneBR } from '@/lib/validation';

type EmpresaFormProps = {
  empresa: Empresa;
  cnpjValido: boolean;
  podeProsseguir: boolean;
  onEmpresaChange: (campo: keyof Empresa, valor: string) => void;
  onProsseguir: () => void;
};

export function EmpresaForm({
  empresa,
  cnpjValido,
  podeProsseguir,
  onEmpresaChange,
  onProsseguir,
}: EmpresaFormProps) {
  return (
    <section className="adesao-card">
      <h2>Dados da Empresa</h2>
      <div className="adesao-grid-2">
        <label>
          CNPJ* {cnpjValido ? 'OK' : ''}
          <input
            value={empresa.cnpj}
            onChange={(event) => onEmpresaChange('cnpj', event.target.value)}
            placeholder="00.000.000/0001-00"
          />
        </label>

        <label>
          Razao Social
          <input
            value={empresa.razaoSocial}
            readOnly
            placeholder="Preenchido automaticamente pelo CNPJ"
            style={{ background: '#f5f5f5', cursor: 'not-allowed' }}
            aria-readonly="true"
          />
        </label>

        <label>
          E-mail da empresa*
          <input
            type="email"
            value={empresa.email}
            onChange={(event) => onEmpresaChange('email', event.target.value)}
            placeholder="contato@empresa.com.br"
          />
        </label>

        <label>
          CEP
          <input
            value={empresa.cep || ''}
            onChange={(event) => onEmpresaChange('cep', event.target.value)}
            placeholder="00000-000"
            maxLength={9}
          />
        </label>

        <label>
          Telefone*
          <input
            value={empresa.telefone}
            onChange={(event) => onEmpresaChange('telefone', event.target.value)}
            placeholder="(11) 99999-9999"
          />
          {empresa.telefone && !isValidPhoneBR(empresa.telefone) && (
            <span className="error-tip">Telefone invalido (use DDD + numero).</span>
          )}
        </label>

        <label>
          Cidade
          <input
            value={empresa.cidade || ''}
            onChange={(event) => onEmpresaChange('cidade', event.target.value)}
            placeholder="Sao Jose do Rio Preto"
          />
        </label>

        <label>
          UF
          <input
            value={(empresa.uf || '').toUpperCase()}
            readOnly
            maxLength={2}
            aria-readonly="true"
            style={{ background: '#f5f5f5', cursor: 'not-allowed' }}
          />
        </label>

        <label>
          Primeiro Nome*
          <input
            value={empresa.atendente}
            onChange={(event) => onEmpresaChange('atendente', event.target.value)}
            placeholder="Insira seu nome"
          />
        </label>
      </div>

      <div className="adesao-actions">
        <button
          disabled={!podeProsseguir}
          onClick={onProsseguir}
          style={{ opacity: podeProsseguir ? 1 : 0.3 }}
        >
          Prosseguir para colaboradores
        </button>
        {!cnpjValido && <p className="error">Informe um CNPJ valido para continuar.</p>}
      </div>
    </section>
  );
}
