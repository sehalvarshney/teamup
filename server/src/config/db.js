import mongoose from 'mongoose';

let listenersAttached = false;

export function maskMongoUri(uri = '') {
  return String(uri).replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@');
}

export async function connectDB(uri) {
  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on('disconnected', () => {
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[MongoDB] Disconnected — waiting for driver reconnect');
      }
    });
    mongoose.connection.on('reconnected', () => {
      if (process.env.NODE_ENV !== 'test') {
        console.log('[MongoDB] Reconnected');
      }
    });
    mongoose.connection.on('error', (err) => {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[MongoDB] Connection error:', err.message);
      }
    });
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
