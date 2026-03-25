'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Colaborador, Empresa, EnvioModo } from '@/types/domain';
import {
  formatCPF,
  isValidCNPJ,
  isValidCPF,
  isValidDateBR,
  isValidEmail,
  isValidPhoneBR,
  normalizeComparableKey,
  normalizeDateAny,
  normalizePersonName,
  onlyDigits,
} from '@/lib/validation';
import { ColaboradorTable } from '@/app/components/adesao/ColaboradorTable';
import { EmpresaForm } from '@/app/components/adesao/EmpresaForm';
import {
  FeedbackModal,
  type FeedbackModalState,
} from '@/app/components/adesao/FeedbackModal';
import { UploadArea } from '@/app/components/adesao/UploadArea';

const MAX_UPLOAD_MB = 10;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const SUCCESS_REDIRECT = '/faq?success=1';

const EMPTY_EMPRESA: Empresa = {
  razaoSocial: '',
  cnpj: '',
  email: '',
  telefone: '',
  cidade: '',
  uf: '',
  cep: '',
  atendente: '',
};

const EMPTY_COLABORADOR: Colaborador = {
  nome: '',
  cpf: '',
  dataNascimento: '',
  nomeMae: '',
};

function pluralize(count: number, singular: string, plural?: string) {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

function isColaboradorCompleto(colaborador: Colaborador): boolean {
  return Boolean(colaborador.nome && isValidCPF(colaborador.cpf) && isValidDateBR(colaborador.dataNascimento));
}

function setSheetCols(sheet: object, cols: Array<{ wch: number }>) {
  (sheet as Record<string, unknown>)['!cols'] = cols;
}

export default function Home() {
  const router = useRouter();

  const [step, setStep] = useState<1 | 2>(1);
  const [envioModo, setEnvioModo] = useState<EnvioModo>('form');
  const [empresa, setEmpresa] = useState<Empresa>(EMPTY_EMPRESA);
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([EMPTY_COLABORADOR]);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [xlsFile, setXlsFile] = useState<File | null>(null);
  const [tenteiEnviar, setTenteiEnviar] = useState(false);
  const [linkToken, setLinkToken] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfOnlyInputRef = useRef<HTMLInputElement | null>(null);
  const xlsOnlyInputRef = useRef<HTMLInputElement | null>(null);

  const [modal, setModal] = useState<FeedbackModalState>({
    open: false,
    title: '',
    message: '',
    kind: 'info',
    countdown: 0,
  });

  const modalTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function closeModal() {
    if (modalTimerRef.current) {
      clearInterval(modalTimerRef.current);
      modalTimerRef.current = null;
    }

    setModal((prev) => ({ ...prev, open: false, countdown: 0 }));
  }

  function openModal(opts: Omit<FeedbackModalState, 'open' | 'countdown'> & { countdown?: number }) {
    if (modalTimerRef.current) {
      clearInterval(modalTimerRef.current);
      modalTimerRef.current = null;
    }

    const initial = Math.max(0, opts.countdown ?? 3);
    setModal({
      open: true,
      title: opts.title,
      message: opts.message,
      kind: opts.kind,
      countdown: initial,
      onOk: opts.onOk,
    });

    if (initial > 0) {
      modalTimerRef.current = setInterval(() => {
        setModal((prev) => {
          if (prev.countdown <= 1) {
            if (modalTimerRef.current) {
              clearInterval(modalTimerRef.current);
              modalTimerRef.current = null;
            }
            return { ...prev, countdown: 0 };
          }

          return { ...prev, countdown: prev.countdown - 1 };
        });
      }, 1000);
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!modal.open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [modal.open]);

  useEffect(
    () => () => {
      if (modalTimerRef.current) {
        clearInterval(modalTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = new URLSearchParams(window.location.search).get('token');
    setLinkToken((token || '').trim());
  }, []);

  function resetAll() {
    setStep(1);
    setEnvioModo('form');
    setPdfFile(null);
    setXlsFile(null);
    setTenteiEnviar(false);
    setEmpresa(EMPTY_EMPRESA);
    setColaboradores([EMPTY_COLABORADOR]);

    if (pdfOnlyInputRef.current) pdfOnlyInputRef.current.value = '';
    if (xlsOnlyInputRef.current) xlsOnlyInputRef.current.value = '';
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const cnpjValido = useMemo(() => isValidCNPJ(empresa.cnpj), [empresa.cnpj]);

  const podeIrParaStep2 = useMemo(
    () =>
      cnpjValido &&
      empresa.razaoSocial.trim().length > 1 &&
      isValidEmail(empresa.email) &&
      isValidPhoneBR(empresa.telefone) &&
      empresa.atendente.trim().length > 1,
    [cnpjValido, empresa.razaoSocial, empresa.email, empresa.telefone, empresa.atendente]
  );

  const todosCPFsValidos = useMemo(
    () => colaboradores.every((colaborador) => colaborador.cpf && isValidCPF(colaborador.cpf)),
    [colaboradores]
  );

  const podeAdicionarColab = useMemo(() => {
    const ultimo = colaboradores[colaboradores.length - 1];
    return isColaboradorCompleto(ultimo);
  }, [colaboradores]);

  useEffect(() => {
    let aborted = false;

    async function fetchCNPJ() {
      if (!cnpjValido) return;

      const url = `/api/cnpj?cnpj=${encodeURIComponent(empresa.cnpj)}`;
      try {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) throw new Error('Falha ao consultar CNPJ');

        const payload = (await response.json()) as Record<string, unknown>;
        if (aborted) return;

        const origem = (payload.origem as Record<string, unknown>) || {};
        const bruto = (payload.bruto as Record<string, unknown>) || {};

        setEmpresa((prev) => ({
          ...prev,
          cidade: typeof origem.cidade === 'string' ? origem.cidade : prev.cidade,
          uf: typeof origem.uf === 'string' ? origem.uf : prev.uf,
          cep: typeof origem.cep === 'string' ? origem.cep : prev.cep,
          razaoSocial:
            typeof bruto.razao_social === 'string' ? String(bruto.razao_social) : prev.razaoSocial,
        }));
      } catch {
        // Ignora erro para nao bloquear preenchimento manual.
      }
    }

    fetchCNPJ();
    return () => {
      aborted = true;
    };
  }, [cnpjValido, empresa.cnpj]);

  async function downloadXlsxTemplate() {
    const XLSX = await import('xlsx');
    const workbook = XLSX.utils.book_new();

    const rows = [
      ['Nome', 'CPF', 'Data de Nascimento', 'Nome da Mae'],
      ['JOAO DA SILVA', '529.982.247-25', '01/02/1990', 'MARIA DA SILVA'],
    ];
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    setSheetCols(sheet, [{ wch: 30 }, { wch: 16 }, { wch: 20 }, { wch: 30 }]);

    XLSX.utils.book_append_sheet(workbook, sheet, 'Colaboradores');

    const output = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([output], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'modelo_colaboradores.xlsx';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileUpload(file: File) {
    const XLSX = await import('xlsx');

    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

    if (!rows.length) {
      alert('A planilha esta vazia.');
      return;
    }

    const mapKey = (obj: Record<string, unknown>, expected: string[]) => {
      const keys = Object.keys(obj);
      for (const key of keys) {
        const normalized = normalizeComparableKey(key);
        if (expected.some((item) => normalizeComparableKey(item) === normalized)) {
          return key;
        }
      }
      return undefined;
    };

    const sample = rows[0];
    const keyNome = mapKey(sample, ['Nome']);
    const keyCpf = mapKey(sample, ['CPF']);
    const keyDataNascimento = mapKey(sample, ['Data de Nascimento', 'Nascimento', 'DataNascimento']);
    const keyMae = mapKey(sample, ['Nome da Mae', 'Nome da Mãe', 'Mae']);

    if (!keyNome || !keyCpf || !keyDataNascimento) {
      openModal({
        title: 'Cabecalhos ausentes',
        message: 'Cabecalhos esperados: Nome, CPF e Data de Nascimento. Nome da Mae e opcional.',
        kind: 'error',
        countdown: 3,
        onOk: closeModal,
      });
      return;
    }

    const validos: Colaborador[] = [];
    const rejeitados: string[] = [];

    rows.forEach((row, index) => {
      const lineNo = index + 2;
      const nome = String(row[keyNome] ?? '').trim();
      const cpf = formatCPF(String(row[keyCpf] ?? ''));
      const dataNascimento = normalizeDateAny(row[keyDataNascimento] ?? '');
      const nomeMae = keyMae ? String(row[keyMae] ?? '').trim() : '';

      const motivos: string[] = [];
      if (!nome) motivos.push('Nome vazio');
      if (!cpf || !isValidCPF(cpf)) motivos.push('CPF invalido');
      if (!dataNascimento || !isValidDateBR(dataNascimento)) motivos.push('Data invalida (use dd/mm/aaaa)');

      if (motivos.length === 0) {
        validos.push({ nome, cpf, dataNascimento, nomeMae });
      } else {
        rejeitados.push(`Linha ${lineNo}: ${motivos.join('; ')}`);
      }
    });

    if (!validos.length) {
      alert(`Nenhuma linha valida encontrada.\n\nProblemas:\n- ${rejeitados.join('\n- ')}`);
      return;
    }

    setColaboradores((prev) => {
      const isOnlyEmpty =
        prev.length === 1 &&
        !prev[0].nome &&
        !prev[0].cpf &&
        !prev[0].dataNascimento &&
        !prev[0].nomeMae;

      const base = isOnlyEmpty ? ([] as Colaborador[]) : [...prev];

      const cpfIndex = new Map<string, number>();
      const nameIndex = new Map<string, number>();

      base.forEach((item, index) => {
        const cpfKey = onlyDigits(item.cpf || '');
        if (cpfKey) cpfIndex.set(cpfKey, index);
        nameIndex.set(normalizePersonName(item.nome), index);
      });

      const adicionados: Colaborador[] = [];
      const atualizados: string[] = [];
      const conflitos: string[] = [];

      for (const novo of validos) {
        const cpfKey = onlyDigits(novo.cpf);
        const nameKey = normalizePersonName(novo.nome);

        if (cpfKey && cpfIndex.has(cpfKey)) {
          const index = cpfIndex.get(cpfKey) as number;
          const old = base[index];
          base[index] = {
            nome: old.nome || novo.nome,
            cpf: old.cpf || novo.cpf,
            dataNascimento: old.dataNascimento || novo.dataNascimento,
            nomeMae: old.nomeMae || novo.nomeMae,
          };
          atualizados.push(`CPF ${novo.cpf} (${novo.nome})`);
          continue;
        }

        if (nameIndex.has(nameKey)) {
          const index = nameIndex.get(nameKey) as number;
          const old = base[index];
          const oldCpfKey = onlyDigits(old.cpf || '');

          if (!oldCpfKey || oldCpfKey === cpfKey || !cpfKey) {
            base[index] = {
              nome: old.nome || novo.nome,
              cpf: old.cpf || novo.cpf,
              dataNascimento: old.dataNascimento || novo.dataNascimento,
              nomeMae: old.nomeMae || novo.nomeMae,
            };

            if (!oldCpfKey && cpfKey) cpfIndex.set(cpfKey, index);
            atualizados.push(`Nome ${novo.nome}`);
          } else {
            conflitos.push(`Nome ${novo.nome}: CPF atual ${old.cpf} diferente do importado ${novo.cpf}`);
          }

          continue;
        }

        if (cpfKey) cpfIndex.set(cpfKey, base.length);
        nameIndex.set(nameKey, base.length);
        base.push(novo);
        adicionados.push(novo);
      }

      const resumo: string[] = [];
      if (adicionados.length) resumo.push(`${adicionados.length} ${pluralize(adicionados.length, 'adicionado')}`);
      if (atualizados.length) resumo.push(`${atualizados.length} ${pluralize(atualizados.length, 'atualizado')}`);
      if (rejeitados.length) {
        resumo.push(`${rejeitados.length} ${pluralize(rejeitados.length, 'invalido')} ignorado${rejeitados.length > 1 ? 's' : ''}`);
      }
      if (conflitos.length) resumo.push(`${conflitos.length} ${pluralize(conflitos.length, 'conflito')}`);

      const linhas = [
        'Importacao concluida.',
        '',
        'Resumo',
        `- ${resumo.length ? resumo.join(' | ') : 'Sem alteracoes'}`,
      ];

      if (rejeitados.length || conflitos.length) {
        linhas.push('', 'Detalhes');
        if (rejeitados.length) {
          linhas.push('Invalidos:');
          linhas.push(...rejeitados.map((item) => `  - ${item}`));
        }
        if (conflitos.length) {
          linhas.push('Conflitos:');
          linhas.push(...conflitos.map((item) => `  - ${item}`));
        }
      }

      openModal({
        title: 'Importacao concluida',
        message: linhas.join('\n'),
        kind: conflitos.length || rejeitados.length ? 'error' : 'success',
        countdown: 3,
        onOk: closeModal,
      });

      return base;
    });
  }

  const handleEmpresaChange = (campo: keyof Empresa, valor: string) => {
    setEmpresa((prev) => ({ ...prev, [campo]: valor }));
  };

  const handleColabChange = (index: number, campo: keyof Colaborador, valor: string) => {
    setColaboradores((prev) =>
      prev.map((colaborador, currentIndex) =>
        currentIndex === index ? { ...colaborador, [campo]: valor } : colaborador
      )
    );
  };

  const addColaborador = () => {
    setColaboradores((prev) => [...prev, { ...EMPTY_COLABORADOR }]);
  };

  const removeColaborador = (index: number) => {
    setColaboradores((prev) => prev.filter((_, currentIndex) => currentIndex !== index));
  };

  async function submitMultipart(
    modo: 'pdf' | 'excel',
    file: File,
    fieldName: 'pdf' | 'xls',
    successTitle: string,
    errorTitle: string
  ) {
    const form = new FormData();
    form.append('modo', modo);
    form.append('empresa', JSON.stringify(empresa));
    form.append(fieldName, file, file.name);
    if (linkToken) form.append('linkToken', linkToken);

    const response = await fetch('/api/adesao', { method: 'POST', body: form });
    if (response.ok) {
      openModal({
        title: successTitle,
        message: 'Adesao recebida com sucesso. Nossa equipe vai conferir os dados.',
        kind: 'success',
        countdown: 3,
        onOk: () => {
          closeModal();
          resetAll();
          router.push(SUCCESS_REDIRECT);
        },
      });
      return;
    }

    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    openModal({
      title: errorTitle,
      message: String(body.error ?? response.statusText),
      kind: 'error',
      countdown: 3,
      onOk: closeModal,
    });
  }

  async function handleSubmit() {
    setTenteiEnviar(true);

    if (envioModo === 'pdf') {
      if (!podeIrParaStep2) {
        alert('Preencha os dados da empresa corretamente.');
        return;
      }
      if (!pdfFile) {
        alert('Selecione um PDF com a lista de colaboradores.');
        return;
      }

      await submitMultipart('pdf', pdfFile, 'pdf', 'PDF enviado com sucesso!', 'Falha ao enviar PDF');
      return;
    }

    if (envioModo === 'excel') {
      if (!podeIrParaStep2) {
        alert('Preencha os dados da empresa corretamente.');
        return;
      }
      if (!xlsFile) {
        alert('Selecione um arquivo .xlsx, .xls ou .csv.');
        return;
      }
      if (xlsFile.size > MAX_UPLOAD_BYTES) {
        alert(`O arquivo tem ${(xlsFile.size / 1024 / 1024).toFixed(1)} MB. O limite e ${MAX_UPLOAD_MB} MB.`);
        return;
      }

      await submitMultipart('excel', xlsFile, 'xls', 'Excel enviado com sucesso!', 'Falha ao enviar Excel');
      return;
    }

    if (!todosCPFsValidos) return;

    const erros: string[] = [];
    if (!podeIrParaStep2) erros.push('Preencha os dados da empresa corretamente.');

    colaboradores.forEach((colaborador, index) => {
      if (!(colaborador.nome && colaborador.cpf && colaborador.dataNascimento)) {
        erros.push(`Colaborador ${index + 1}: preencha nome, CPF e data de nascimento.`);
      }
      if (colaborador.cpf && !isValidCPF(colaborador.cpf)) {
        erros.push(`Colaborador ${index + 1}: CPF invalido.`);
      }
      if (colaborador.dataNascimento && !isValidDateBR(colaborador.dataNascimento)) {
        erros.push(`Colaborador ${index + 1}: data de nascimento invalida.`);
      }
    });

    if (erros.length) {
      alert(erros.join('\n'));
      return;
    }

    const payload = { empresa, colaboradores, linkToken: linkToken || undefined };
    const response = await fetch('/api/adesao', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      openModal({
        title: 'Enviado com sucesso!',
        message: 'Adesao recebida com sucesso. Nossa equipe vai conferir os dados.',
        kind: 'success',
        countdown: 3,
        onOk: () => {
          closeModal();
          resetAll();
          router.push(SUCCESS_REDIRECT);
        },
      });
      return;
    }

    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    openModal({
      title: 'Falha ao enviar',
      message: String(body.error ?? response.statusText),
      kind: 'error',
      countdown: 3,
      onOk: closeModal,
    });
  }

  const okEnabled = modal.countdown === 0;

  return (
    <main className="adesao-container">
      <h1>Adesao - Produto Convencao Coletiva</h1>
      <p className="adesao-muted">Preencha os dados abaixo. O envio encaminha para nossa equipe.</p>

      <EmpresaForm
        empresa={empresa}
        cnpjValido={cnpjValido}
        podeProsseguir={podeIrParaStep2}
        onEmpresaChange={handleEmpresaChange}
        onProsseguir={() => setStep(2)}
      />

      {step === 2 && (
        <section className="adesao-card">
          <h2>Dados Colaboradores</h2>

          <div className="adesao-modes">
            <label className="adesao-mode-item">
              <input
                type="radio"
                name="modo"
                value="form"
                checked={envioModo === 'form'}
                onChange={() => setEnvioModo('form')}
              />
              Preencher/importar na tela
            </label>

            <label className="adesao-mode-item">
              <input
                type="radio"
                name="modo"
                value="pdf"
                checked={envioModo === 'pdf'}
                onChange={() => setEnvioModo('pdf')}
              />
              Anexar PDF com a lista (sem leitura)
            </label>

            <label className="adesao-mode-item">
              <input
                type="radio"
                name="modo"
                value="excel"
                checked={envioModo === 'excel'}
                onChange={() => setEnvioModo('excel')}
              />
              Anexar Excel com a lista (sem leitura)
            </label>
          </div>

          {envioModo === 'pdf' && (
            <>
              <UploadArea
                title="Anexar PDF com a lista de colaboradores"
                description={
                  <>
                    Selecione um arquivo <strong>.pdf</strong> (max. {MAX_UPLOAD_MB} MB). O arquivo sera
                    enviado em anexo (sem leitura de conteudo).
                  </>
                }
              >
                <input
                  ref={pdfOnlyInputRef}
                  type="file"
                  accept="application/pdf"
                  onClick={(event) => {
                    (event.currentTarget as HTMLInputElement).value = '';
                  }}
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    if (file && file.size > MAX_UPLOAD_BYTES) {
                      alert(
                        `O PDF tem ${(file.size / 1024 / 1024).toFixed(1)} MB. O limite e ${MAX_UPLOAD_MB} MB.`
                      );
                      setPdfFile(null);
                      (event.currentTarget as HTMLInputElement).value = '';
                      return;
                    }
                    setPdfFile(file);
                  }}
                />

                {pdfFile && (
                  <p className="adesao-fileinfo">
                    Selecionado: {pdfFile.name} ({(pdfFile.size / 1024 / 1024).toFixed(1)} MB)
                  </p>
                )}
              </UploadArea>

              <div className="adesao-actions">
                <button
                  onClick={() => {
                    setStep(1);
                    setTenteiEnviar(false);
                    setPdfFile(null);
                    if (pdfOnlyInputRef.current) pdfOnlyInputRef.current.value = '';
                  }}
                  className="secondary"
                >
                  Voltar
                </button>
                <button onClick={handleSubmit} disabled={!pdfFile || !podeIrParaStep2}>
                  Enviar PDF
                </button>
              </div>
            </>
          )}

          {envioModo === 'excel' && (
            <>
              <UploadArea
                title="Anexar Excel com a lista de colaboradores"
                description={
                  <>
                    Selecione um arquivo <strong>.xlsx</strong>, <strong>.xls</strong> ou <strong>.csv</strong>{' '}
                    (max. {MAX_UPLOAD_MB} MB). O arquivo sera enviado em anexo (sem leitura de conteudo).
                  </>
                }
              >
                <input
                  ref={xlsOnlyInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/csv"
                  onClick={(event) => {
                    (event.currentTarget as HTMLInputElement).value = '';
                  }}
                  onChange={(event) => {
                    const inputElement = event.currentTarget as HTMLInputElement;
                    const file = inputElement.files?.[0] ?? null;

                    if (!file) {
                      setXlsFile(null);
                      return;
                    }

                    const sizeMB = file.size / 1024 / 1024;
                    if (sizeMB > MAX_UPLOAD_MB) {
                      openModal({
                        title: 'Arquivo muito grande',
                        message: `O arquivo tem ${sizeMB.toFixed(1)} MB. O limite e ${MAX_UPLOAD_MB} MB.`,
                        kind: 'error',
                        countdown: 3,
                        onOk: () => {
                          closeModal();
                          setXlsFile(null);
                          inputElement.value = '';
                        },
                      });
                      return;
                    }

                    const name = (file.name || '').toLowerCase();
                    const okExt = name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv');
                    const okMime =
                      file.type ===
                        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
                      file.type === 'application/vnd.ms-excel' ||
                      file.type === 'text/csv' ||
                      file.type === 'application/csv';

                    if (!okExt && !okMime) {
                      openModal({
                        title: 'Tipo de arquivo invalido',
                        message: 'Escolha um arquivo .xlsx, .xls ou .csv.',
                        kind: 'error',
                        countdown: 3,
                        onOk: () => {
                          closeModal();
                          setXlsFile(null);
                          inputElement.value = '';
                        },
                      });
                      return;
                    }

                    setXlsFile(file);
                  }}
                />

                {xlsFile && (
                  <p className="adesao-fileinfo">
                    Selecionado: {xlsFile.name} ({(xlsFile.size / 1024 / 1024).toFixed(1)} MB)
                  </p>
                )}
              </UploadArea>

              <div className="adesao-actions">
                <button
                  onClick={() => {
                    setStep(1);
                    setTenteiEnviar(false);
                    setXlsFile(null);
                    if (xlsOnlyInputRef.current) xlsOnlyInputRef.current.value = '';
                  }}
                  className="secondary"
                >
                  Voltar
                </button>
                <button onClick={handleSubmit} disabled={!xlsFile || !podeIrParaStep2}>
                  Enviar Excel
                </button>
              </div>
            </>
          )}

          {envioModo === 'form' && (
            <>
              <UploadArea
                title="Importar colaboradores por planilha"
                description={
                  <>
                    Formatos aceitos: <strong>.xlsx</strong>, <strong>.xls</strong> e <strong>.csv</strong>.
                    Cabecalhos: <em>Nome</em>, <em>CPF</em>, <em>Data de Nascimento</em> (opcional:{' '}
                    <em>Nome da Mae</em>).
                  </>
                }
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onClick={(event) => {
                    (event.currentTarget as HTMLInputElement).value = '';
                  }}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) handleFileUpload(file);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                />

                <div className="adesao-actions adesao-actions-compact">
                  <button type="button" className="secondary" onClick={downloadXlsxTemplate}>
                    Baixar modelo XLSX
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setColaboradores([{ ...EMPTY_COLABORADOR }])}
                  >
                    Limpar lista
                  </button>
                </div>
              </UploadArea>

              <ColaboradorTable
                colaboradores={colaboradores}
                podeAdicionar={podeAdicionarColab}
                tentouEnviar={tenteiEnviar}
                todosCPFsValidos={todosCPFsValidos}
                onChange={handleColabChange}
                onRemove={removeColaborador}
                onAdicionar={addColaborador}
              />

              <div className="adesao-actions">
                <button
                  onClick={() => {
                    setStep(1);
                    setTenteiEnviar(false);
                  }}
                  className="secondary"
                >
                  Voltar
                </button>
                <button onClick={handleSubmit}>Enviar</button>
              </div>
            </>
          )}
        </section>
      )}

      <FeedbackModal
        modal={modal}
        okEnabled={okEnabled}
        onConfirm={() => {
          if (okEnabled) {
            modal.onOk?.();
          }
        }}
      />
    </main>
  );
}
