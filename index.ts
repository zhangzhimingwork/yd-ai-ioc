import CreateIoc from './ioc';
import { Parser } from 'acorn';
import { simple } from 'acorn-walk';
import 'reflect-metadata';

interface IIndexService {
  log(str: string): void;
}
class IndexService implements IIndexService {
  log(str: string) {
    console.log(str);
  }
}
const TYPES = {
  indexService: Symbol.for('indexService'),
};
//创建容器
const container = new CreateIoc();
//起个名字 单例、每次都new一下
container.bind(TYPES.indexService, () => new IndexService());
//拦截这个类 分析这个类的构造函数的参数有哪些
//通过容器去取
// function controller(): ClassDecorator {
//   return function (target: Function) {
//     // You can add decorator logic here if needed
//   };
// }
function extractConstructorParams(classCode: Function) {
  //真正去解决在这里
  const ast = Parser.parse(classCode.toString(), {
    ecmaVersion: 2022, // 使用新版本以支持类字段语法
    sourceType: 'module',
  });

  const constructorParams: string[] = [];
  simple(ast, {
    MethodDefinition(node) {
      // console.log('node: ', node);
      if (node.kind === 'constructor') {
        node.value.params.forEach((param) => {
          if (param.type === 'Identifier') {
            constructorParams.push(param.name);
          } else if (
            param.type === 'AssignmentPattern' &&
            param.left.type === 'Identifier'
          ) {
            constructorParams.push(param.left.name);
          }
        });
      }
    },
  });
  console.log('ast: ', constructorParams);
  return constructorParams;
}
function inject(serviceIdentifier: symbol) {
  //维护一个全局的注入参数
  return (target: Object, targetKey: string | undefined, index: number) => {
    if (!targetKey) {
      //js元编程
      Reflect.defineMetadata(
        serviceIdentifier,
        container.get(serviceIdentifier),
        target
      );
    }
  };
}

// function haskey<O extends object>(obj: O, key: PropertyKey) {
//   return obj.hasOwnProperty(key);
// }

function controller<T extends { new (...args: any[]): {} }>(constructor: T) {
  return class extends constructor {
    constructor(...args: any[]) {
      super(...args);
      //通过代理类注入进去了
      // this.indexService = new IndexService();
      //动态分析我的构造函数里有什么参数呢？
      const _parmas = extractConstructorParams(constructor);
      let identity: string;
      // 1.应该AST的这棵树 只接受带inject
      // 2.identity 在不在那个大的TYPES 所有的key里
      // 3.维护一个数组 这些是需要被 inject identity不在这个数组里
      for (identity of _parmas) {
        const _key = TYPES[identity as keyof typeof TYPES];
        console.log('identity: ', identity, _key);
        // this[identity] = container.get(TYPES[identity]);
        const _service = container.get(_key);
        console.log('_service: 🍌', _service);
        if (_service) {
          // haskey(this,identity)
          //  (this as Record<string, any>)
          //   this[identity] = Reflect.getMetadata(
          //     TYPES[identity as keyof typeof TYPES],
          //     constructor
          //   );
          Reflect.set(this, identity, Reflect.getMetadata(_key, constructor));
        }
      }
    }
  };
}
@controller
class IndexController {
  indexService!: IndexService;
  a: number;

  // constructor == IndexController
  constructor(
    a: number,
    @inject(TYPES.indexService) indexService?: IndexService
  ) {
    this.a = a;
  }
  info() {
    this.indexService.log('京程一灯 🏮' + Math.random());
    console.log('参数a🍌', this.a);
  }
}
const index = new IndexController(2024);
index.info();
