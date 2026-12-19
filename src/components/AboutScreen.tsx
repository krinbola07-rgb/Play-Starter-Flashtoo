import React from 'react';
import { FolderPlus, Gamepad2, Globe, ShieldCheck } from 'lucide-react';

interface AboutScreenProps {
  open: boolean;
  onClose: () => void;
  aboutRef: React.RefObject<HTMLDivElement | null>;
}

export const AboutScreen: React.FC<AboutScreenProps> = ({ open, onClose, aboutRef }) => {
  return (
    <div id="about" ref={aboutRef} className={open ? 'lay on' : 'lay'}>
      <button type="button" className="back" onClick={onClose}>
        ‹ Voltar
      </button>
      <h1 className="ph">Sobre PS</h1>

      <div className="about-wrap">
        <div className="about-hero">
          <div className="about-lg">PS</div>
          <div className="about-hero-text">
            <h2>PLAYER STAR TER</h2>
            <p>
              Central independente de jogos Flash e HTML5 inspirada na experiência de console, com
              temas personalizáveis, conta vinculada por e-mail, perfil social e suporte a teclado e
              controle.
            </p>
          </div>
        </div>

        <div className="about-grid">
          <section className="about-card">
            <div className="about-card-head">
              <Gamepad2 className="about-icon" aria-hidden="true" />
              <h3>Controles</h3>
            </div>
            <ul className="about-keys">
              <li>
                <strong>Setas / WASD</strong> — Navegar pelos jogos e menus
              </li>
              <li>
                <strong>Enter / Espaço / Z</strong> — Abrir ou confirmar
              </li>
              <li>
                <strong>Esc / Backspace / X</strong> — Voltar ou fechar tela
              </li>
              <li>
                <strong>P / Tab</strong> — Menu rápido • <strong>K</strong> — Controle virtual
              </li>
            </ul>
          </section>

          <section className="about-card">
            <div className="about-card-head">
              <FolderPlus className="about-icon" aria-hidden="true" />
              <h3>Seus Jogos</h3>
            </div>
            <p>
              Adicione arquivos <code>.swf</code> ou <code>.html</code> na pasta <code>jogos/</code>{' '}
              e coloque imagens com o mesmo nome nas pastas <code>covers/</code> e{' '}
              <code>backgrounds/</code> para aparecerem com capa e fundo no menu.
            </p>
          </section>

          <section className="about-card">
            <div className="about-card-head">
              <Globe className="about-icon" aria-hidden="true" />
              <h3>Conta & Perfil Social</h3>
            </div>
            <p>
              Conecte sua conta de e-mail para escolher seu nome, adicionar amigos usando o e-mail,
              ver o que estão jogando, acompanhar seguidores e manter sua biografia segura.
            </p>
          </section>

          <section className="about-card about-legal">
            <div className="about-card-head">
              <ShieldCheck className="about-icon" aria-hidden="true" />
              <h3>Aviso Legal</h3>
            </div>
            <p>
              Projeto independente sem nenhuma associação, parceria ou aprovação da Sony nem do
              PlayStation. Todas as marcas e jogos pertencem aos seus respectivos criadores.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
