import { request, summary, body, middlewares, tagsAll } from 'koa-swagger-decorator'
import jwt from 'jsonwebtoken'
import { genToken, Success, Failed, HttpException } from '../utils'
import { ValidateContext, validator } from '../middlewares'
import { SignUpDto, SignInDto, TokenDto } from '../dto'
import { User } from '../entities/user.entity'
import { db } from '../services/db.serv'
import { ObjectId } from 'mongodb'

@tagsAll(['Auth'])
export default class AuthController {
  @request('post', '/signup')
  @summary('注册接口')
  @middlewares([validator(SignUpDto)])
  @body({
    username: { type: 'string', required: true, example: 'admin' },
    password: { type: 'string', required: true, example: '123456' },
    email: { type: 'string', required: true, example: 'admin@example.com' },
  })
  async signUp(ctx: ValidateContext) {
    const userRepository = db.getRepository(User)
    // 1.检查邮箱是否已存在
    if (await userRepository.findOne({ where: { email: ctx.dto.email } })) {
      throw new Failed({ msg: '该邮箱已被注册' })
    } else {
      const user = userRepository.create()
      Object.assign(user, ctx.dto)
      user.hashPassword(ctx.dto.password)
      await userRepository.save(user)
      throw new Success({ status: 201, msg: '注册成功', data: { user } })
    }
  }

  @request('post', '/signin')
  @summary('登录接口')
  @middlewares([validator(SignInDto)])
  @body({
    username: { type: 'string', required: true, example: 'admin' },
    password: { type: 'string', required: true, example: '123456' },
  })
  async signIn(ctx: ValidateContext) {
    const userRepository = db.getRepository(User)
    const user = await userRepository.findOneBy({ username: ctx.dto.username })
    // 1.检查用户是否存在
    if (!user) {
      throw new HttpException('not_found', { msg: '用户不存在' })
    }
    // 2.校验用户密码
    if (!user.comparePassword(ctx.dto.password)) {
      throw new HttpException('auth_denied', { msg: '密码错误' })
    }
    // 3.生成token
    const { password, token, ...rest } = user
    const accessToken = genToken(rest)
    const refreshToken = genToken(rest, 'REFRESH', '1d')
    // 4.更新用户token
    user.token = refreshToken
    await userRepository.save(user)

    throw new Success({ msg: '登录成功', data: { accessToken, refreshToken } })
  }

  @request('get', '/token')
  @summary('刷新token')
  async token(ctx: ValidateContext) {
    const userRepository = db.getRepository(User)
    const user = await userRepository.findOneBy({ _id: new ObjectId(ctx.state.user._id) })
    // 1.检查用户是否存在
    if (!user) {
      throw new HttpException('not_found', { msg: '用户不存在' })
    }

    // 5.生成新的token
    const { password, token, ...rest } = user
    const accessToken = genToken(rest)
    const refreshToken = genToken(rest, 'REFRESH', '1d')
    user.token = refreshToken
    await userRepository.save(user)

    throw new Success({ msg: '刷新token成功', data: { accessToken, refreshToken } })
  }

  @request('get', '/logout')
  @summary('退出')
  async logout(ctx: ValidateContext) {
    const userRepository = db.getRepository(User)
    const user = await userRepository.findOneBy({ _id: ctx.state.user._id })
    // 1.检查用户是否存在
    if (user) {
      user.token = ''
      await userRepository.save(user)
    }

    throw new Success({ status: 204, msg: '退出成功' })
  }
}
export const authController = new AuthController()
