import { Bookmark, Library as LibraryIcon } from 'lucide-react';
import '../assets/Header.css'

////////////////////////////////////////////////////////////////////////////////////////////////
//                          Definición de las variables estáticas
////////////////////////////////////////////////////////////////////////////////////////////////

const Lenguajes = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'de', name: 'German' },
  { code: 'fr', name: 'French' }
];

////////////////////////////////////////////////////////////////////////////////////////////////
//                                 Componente principal
////////////////////////////////////////////////////////////////////////////////////////////////

const Header = ({
    idiomaUsuario, // El idioma nativo del usuario
    setIdiomaUsuario,
    idiomaAprendizaje, // El idioma que el usuario desea aprender
    setIdiomaAprendizaje,
    vista, // La vista de pantalla (en el Header podemos cambiar entre "library" y "glossary")
    setVista
}) => {
    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                              Funciones de manejo de eventos
    ////////////////////////////////////////////////////////////////////////////////////////////////

    // Manejar el comportamiento sobre el cambio de idioma
    const manejarCambioIdiomaUsuario = (eventoCambio) => {
        const nuevoIdiomaNativo = eventoCambio.target.value; // Detecta el idioma nativo elegido por el usuario
        setIdiomaUsuario(nuevoIdiomaNativo); // Actualizamos el estado de idiomaUsuario

        // Si el idioma nativo elegido es igual al idiom de aprendizaje
        if (nuevoIdiomaNativo === idiomaAprendizaje) {
            // Buscamos en la lista de idiomas el primer idioma que encuentre que no sea nuestro idioma nativo
            const idiomaRespaldo = Lenguajes.find(idiomaBase => idiomaBase.code !== nuevoIdiomaNativo);
            setIdiomaAprendizaje(idiomaRespaldo.code); // Actualizamos el estado de idiomaUsuario
        }
    };

    ////////////////////////////////////////////////////////////////////////////////////////////////
    //                            Representación de la interfaz
    ////////////////////////////////////////////////////////////////////////////////////////////////

    return (
        // El contenedor principal de la barra cabecera
        <header className="header_contenedor">
            {/* La parte izquierda */}
            <div className="header_seccionLogo" onClick={() => setVista('library')}>
                {/* El icono de LexisLumen */}
                <img
                    src="/icono.png"
                    alt="LexisLumen Logo"
                    className="header_imagenLogo"
                />
                {/* El nombre de la página web */}
                <span className="header_textoLogo">Lexis<span className="header_acentoLogo">Lumen</span></span>
            </div>

            {/* La parte central */}
            <div className="header_seccionControles">
                {/* Los selectores de idioma */}
                <div className="header_pildoraIdioma">
                    {/* El idioma nativo del usuario */}
                    <span className="header_textoEtiquetaIdioma">I speak:</span>
                    <select
                        value={idiomaUsuario}
                        onChange={manejarCambioIdiomaUsuario}
                        className="header_selectorIdioma"
                    >
                        {Lenguajes.map(idiomaLista => <option key={idiomaLista.code} value={idiomaLista.code}>{idiomaLista.name}</option>)}
                    </select>

                    <span className="header_separadorIdioma">|</span>

                    {/* El idioma que el usuario desea aprender */}
                    <span className="header_textoEtiquetaIdioma">Learning:</span>
                    <select
                        value={idiomaAprendizaje}
                        onChange={(e) => setIdiomaAprendizaje(e.target.value)}
                        className="header_selectorIdioma"
                    >
                        {Lenguajes.map(idiomaLista => (
                            <option key={idiomaLista.code} value={idiomaLista.code} disabled={idiomaLista.code === idiomaUsuario}>{idiomaLista.name}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* La parte derecha*/}
            <div className="header_acciones">
                {/* El botón para cambiar la vista de biblioteca */}
                <button
                    onClick={() => setVista('library')}
                    className={`header_botonIcono ${vista === 'library' ? 'header_activo' : ''}`}
                    title="Library"
                >
                    <LibraryIcon size={20} />
                </button>
                {/* El botón para cambiar la vista de glosario */}
                <button
                    onClick={() => setVista('glossary')}
                    className={`header_botonIcono ${vista === 'glossary' ? 'header_activo' : ''}`}
                    title="Glossary"
                >
                    <Bookmark size={20} />
                </button>
            </div>
        </header>
    );
};

export default Header;