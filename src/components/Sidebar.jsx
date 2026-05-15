import { X, Volume2, Bookmark, Settings, Key, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import '../assets/Sidebar.css'

////////////////////////////////////////////////////////////////////////////////////////////////
//                          Componente Principal Word
////////////////////////////////////////////////////////////////////////////////////////////////
const Sidebar = ({
  estaAbierto, // El booleano para identificar si el panel lateral está abierto
  alCerrar,
  datosPalabraSeleccionada, // La información de la palabra marcada
  setDatosPalabraSeleccionada,
  idiomaAprendizaje, // El idioma del texto original
  idiomaUsuario, // EL idioma de traducción
  tema, // El tema de apariencia
  setTema,
  tamanoTexto, // El tamaño de fuente que muestra los textos
  setTamanoTexto,
  fuenteTexto, // El tipo de fuente
  setFuenteTexto,
  reproducirPronunciacion,
  anadirAGlosario,
  claveApi, // La clave API de DeepL
  guardarClaveApi,
  estadoClaveApi // El estado para saber si la clave introducida es válida
}) => {
  ////////////////////////////////////////////////////////////////////////////////////////////////
  //                             Representación de la interfaz
  ////////////////////////////////////////////////////////////////////////////////////////////////

  return (
    // El contenedor principal del panel lateral
    <aside className={`sidebar_contenedor ${estaAbierto ? 'sidebar_abierto' : ''}`}>
      <div className="sidebar_contenido">

        {/* La parte del encabezado */}
        <div className="sidebar_encabezado">

          {/* El título (depende de qué vista estamos) */}
          <h3 className="sidebar_titulo">
            {datosPalabraSeleccionada ? 'Word Analysis' : 'Settings'}
          </h3>

          {/* El botón para cerrar el panel lateral */}
          <button onClick={alCerrar} className="sidebar_botonIcono">
            <X size={20} />
          </button>
        </div>

        {/* Vista del diccionario */}
        {datosPalabraSeleccionada ? (
          <div className="sidebar_contenedorDetallePalabra">

            {/* La tarjeta de información */}
            <div className="sidebar_tarjetaPalabra">

              {/* La palabra original seleccionada */}
              <h2 className="sidebar_tituloPalabra">
                {datosPalabraSeleccionada.palabra}
              </h2>

              {/* El idioma de la palabra*/}
              <p className="sidebar_metaPalabra">
                Detected: {idiomaAprendizaje.toUpperCase()}
              </p>

              <div className="sidebar_separador"></div>

              {/* La traducción de la palabra */}
              <h4 className="sidebar_etiquetaSignificado">
                Translation ({idiomaUsuario.toUpperCase()})
              </h4>
              <p className="sidebar_textoSignificado">
                {datosPalabraSeleccionada.traduccion || 'Translating...'}
              </p>

              {/* La definición de la palabra */}
              {datosPalabraSeleccionada.definicion && (
                <>
                  <h4 className="sidebar_etiquetaSignificado">
                    Meaning ({"EN"})
                  </h4>
                  <p className="sidebar_textoDefinicion">
                    {datosPalabraSeleccionada.definicion}
                  </p>
                </>
              )}

              {/* El contenedor de los botones interactivos */}
              <div className="sidebar_botonesAccion">

                {/* El botón para reproducir la pronunciación de la palabra */}
                <button
                  onClick={() => reproducirPronunciacion(datosPalabraSeleccionada.palabra, idiomaAprendizaje)}
                  className="sidebar_botonSecundario"
                >
                  <Volume2 size={16} /> Listen
                </button>

                {/* El botón para guardar la palabra en el glosario */}
                <button
                  onClick={anadirAGlosario}
                  className="sidebar_botonPrimario"
                >
                  <Bookmark size={16} /> Save
                </button>
              </div>

              <div className="sidebar_separador"></div>

            </div>

            {/* El botón para volver a la vista de configuración */}
            <button
              onClick={() => setDatosPalabraSeleccionada(null)}
              className="sidebar_botonVolver"
            >
              Back to Settings
            </button>
          </div>
        ) : ( // Vista de la configuración

          <div>
            <section className="sidebar_grupoAjustes">

              {/* El título del bloque apariencia */}
              <h4 className="sidebar_etiquetaAjustes">
                <Settings size={12} /> Appearance
              </h4>

              {/* Los botones para cambiar el tema del Reader */}
              <div className="sidebar_alternadorTema">
                {['light', 'sepia', 'dark'].map(temaIterado => (
                  <button
                    key={temaIterado}
                    onClick={() => setTema(temaIterado)}
                    className={`sidebar_botonTema ${tema === temaIterado ? 'sidebar_activo' : ''}`}
                  >
                    {temaIterado}
                  </button>
                ))}
              </div>

              {/* El deslizador para cambiar el tamaño de letra*/}
              <div className="sidebar_contenedorDeslizador">

                <div className="sidebar_encabezadoDeslizador">
                  <span>Size</span>
                  <span>{tamanoTexto}px</span>
                </div>

                <input
                  type="range"
                  min="16" max="42"
                  value={tamanoTexto}
                  onChange={(e) => setTamanoTexto(parseInt(e.target.value))}
                  className="sidebar_entradaRango"
                />
              </div>

              {/* Los botones para cambiar el tipo de letra */}
              <div className="sidebar_opcionesFuente">

                <button
                  onClick={() => setFuenteTexto('app_fuenteSerif')}
                  className={`sidebar_botonFuente ${fuenteTexto === 'app_fuenteSerif' ? 'sidebar_activo' : ''}`}
                >
                  Serif
                </button>

                <button
                  onClick={() => setFuenteTexto('app_fuenteSans')}
                  className={`sidebar_botonFuente ${fuenteTexto === 'app_fuenteSans' ? 'sidebar_activo' : ''}`}
                >
                  Sans
                </button>
              </div>

            </section>

            {/* El contenedor para mostrar el estado de API */}
            <section className="sidebar_grupoAjustes">

              {/* El título del bloque de API */}
              <h4 className="sidebar_etiquetaAjustes">
                <Key size={12} /> Translation API
              </h4>

              {/* La casilla para introducir la clave API */}
              <input
                type="password"
                className={`sidebar_entradaTexto ${estadoClaveApi === 'valida' ? 'sidebar_entradaValida' :
                  estadoClaveApi === 'invalida' ? 'sidebar_entradaInvalida' : ''
                  }`}
                placeholder="DeepL API Key (Optional)"
                value={claveApi}
                onChange={(e) => guardarClaveApi(e.target.value)}
              />

              {/* El mensaje que indica la validación de la clave */}
              <div className={`sidebar_estadoApi sidebar_estado_${estadoClaveApi}`}>
                {estadoClaveApi === 'vacia' && <span> Empty API key (Using MyMemory) </span>}
                {estadoClaveApi === 'comprobando' && <><Loader size={12} /> Checking key...</>}
                {estadoClaveApi === 'valida' && <><CheckCircle size={12} /> DeepL active </>}
                {estadoClaveApi === 'invalida' && <><AlertCircle size={12} /> Invalid key (Using MyMemory) </>}
              </div>
            </section>

            {/* El contenedor de instrucciones */}
            <div className="sidebar_cajaInformacion">

              <h4>How to use</h4>

              <ul>
                <li><b>Left Click</b> a word to illuminate.</li>
                <li><b>Click again</b> to view the detail.</li>
                <li><b>Right Click</b> a word to extinguish.</li>
              </ul>
            </div>
          </div>
        )}

      </div>
    </aside>
  );
};

export default Sidebar;