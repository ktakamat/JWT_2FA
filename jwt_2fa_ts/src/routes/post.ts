import { FastifyInstance, FastifyPluginOptions, FastifyPluginAsync } from 'fastify';
import { publicPosts, privatePosts } from '../db/Post';
import { checkJWT } from '../middleware/checkJWT';

const postRoutes: FastifyPluginAsync = async (server: FastifyInstance, options: FastifyPluginOptions) => {

  server.get('/public', async (request, reply) => {
    return publicPosts;
  });

  server.get('/private', { preHandler: [checkJWT] }, async (request, reply) => {
    return privatePosts;
  });

};

export default (postRoutes);