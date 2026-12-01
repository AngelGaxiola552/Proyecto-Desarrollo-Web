// Conexión a MongoDB Atlas usando Mongoose.
// Se llama una sola vez desde index.js antes de arrancar el servidor HTTP.
const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI en las variables de entorno');

  await mongoose.connect(uri);
  console.log('MongoDB Atlas conectado');
}

module.exports = { connectDB };
