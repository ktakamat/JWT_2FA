import fastify, { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import postRoutes from './routes/post';
import fastifyJwt from '@fastify/jwt';

dotenv.config();

const server: FastifyInstance = fastify({
  logger: true,
});


server.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
  return { message: 'Hello Fastify' };
});


server.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || 'fallback_secret'
});

server.register(postRoutes, { prefix: '/post' });


server.register(authRoutes, { prefix: '/auth' });


const start = async () => {
  try {
    const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 8080;
    await server.listen({ port: port, host: '0.0.0.0' });
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();