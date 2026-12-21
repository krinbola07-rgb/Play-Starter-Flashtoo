import React from 'react';
import { ArrowLeft, FolderPlus, Gamepad2, Globe, Info, ShieldCheck } from 'lucide-react';
import { Ps4CircleGlyph } from './Ps4Icons';

interface AboutScreenProps {
  open: boolean;
  onClose: () => void;
  aboutRef: React.RefObject<HTMLDivElement | null>;
  onUnlockSecretTutorial?: () => void;
}

export const AboutScreen: React.FC<AboutScreenProps> = ({
  open,
  onClose,
  aboutRef,
  onUnlockSecretTutorial,
}) => {
  const secretTapRef = React.useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  const handleSecretTap = () => {
    const now = Date.now();
    const prev = secretTapRef.current;
    const count = now - prev.lastAt > 2500 ? 1 : prev.count + 1;
    secretTapRef.current = { count, lastAt: now };
    if (count >= 7) {
      secretTapRef.current = { count: 0, lastAt: 0 };
      onUnlockSecretTutorial?.();
    }
  };

  return (
    <div id="about" ref={aboutRef} className={`lay ps4-about-screen${open ? ' on' : ''}`}>
      <div className="ps4-panel-shell">
        <header className="ps4-panel-head">
          <div className="ps4-panel-head-left">
            <button type="button" className="ps4p-back" onClick={onClose}>
              <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
              <span>Voltar</span>
            </button>
            <div className="ps4-panel-title-wrap">
              <div className="ps4-panel-emblem" aria-hidden="true">
                <Info />
              </div>
              <div>
                <h1 className="ph">Sobre o Sistema</h1>
                <span className="ps4-panel-sub">Informações do console, atalhos e organização</span>
              </div>
            </div>
          </div>
        </header>

        <div className="about-wrap">
          <div className="about-hero">
            <div
              className="about-lg"
              onClick={handleSecretTap}
              role="presentation"
            >
              PS
            </div>
            <div className="about-hero-text">
              <h2>PLAYER STARTER</h2>
              <p>
                Central independente de jogos HTML5, Flash e emuladores inspirada no sistema de console,
                com temas personalizáveis, fontes importadas, pastas no menu, Play Store e perfil social.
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
                  <strong>P / Tab</strong> — Menu rápido · <strong>K</strong> — Controle virtual
                </li>
              </ul>
            </section>

            <section className="about-card">
              <div className="about-card-head">
                <FolderPlus className="about-icon" aria-hidden="true" />
                <h3>Seus Jogos e Pastas</h3>
              </div>
              <p>
                Adicione arquivos <code>.swf</code>, <code>.html</code> ou ROMs na pasta{' '}
                <code>jogos/</code> e imagens com o mesmo nome em <code>covers/</code> e{' '}
                <code>backgrounds/</code>, ou crie pastas direto pelo Menu Rápido.
              </p>
            </section>

            <section className="about-card">
              <div className="about-card-head">
                <Globe className="about-icon" aria-hidden="true" />
                <h3>Conta e Rede Social</h3>
              </div>
              <p>
                Conecte sua conta de e-mail para personalizar seu perfil, publicar e baixar jogos na
                Play Store, conversar com amigos e sincronizar preferências.
              </p>
            </section>

            <section className="about-card about-legal">
              <div className="about-card-head">
                <ShieldCheck className="about-icon" aria-hidden="true" />
                <h3>Aviso Legal</h3>
              </div>
              <p>
                Projeto independente sem associação, parceria ou aprovação da Sony nem do
                PlayStation. Todas as marcas e jogos pertencem aos seus respectivos criadores.
              </p>
            </section>
          </div>
        </div>

        <footer className="ps4-panel-hints" aria-hidden="true">
          <span className="ps4-hint-item">
            <Ps4CircleGlyph className="ps4-hint-glyph" />
            <span>Voltar</span>
          </span>
        </footer>
      </div>
    </div>
  );
};
