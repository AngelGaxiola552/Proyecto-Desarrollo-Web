// Foto de perfil redonda. Si el usuario no tiene foto, muestra sus iniciales.
export default function Avatar({ usuario, tamano = 32 }) {
  const estilo = { width: tamano, height: tamano, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 };

  if (usuario?.avatar) {
    return <img src={usuario.avatar} alt={`Foto de ${usuario.name}`} style={estilo} />;
  }

  const iniciales = (usuario?.name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((palabra) => palabra[0].toUpperCase())
    .join('');

  return (
    <span
      className="d-inline-flex align-items-center justify-content-center bg-secondary text-white fw-semibold"
      style={{ ...estilo, fontSize: tamano * 0.4 }}
    >
      {iniciales}
    </span>
  );
}
