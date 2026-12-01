// Punto de entrada: carga variables de entorno, conecta a MongoDB y arranca el servidor HTTP.
require('dotenv').config();
const { connectDB } = require('./db');
const app = require('./app');

const PORT = process.env.PORT || 3001;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`NetScope API corriendo en http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('No se pudo conectar a MongoDB:', err.message);
    process.exit(1);
  });
