import { java, type ModelFixture } from './types';

export default {
  name: '06 packages and imports: single, wildcard, qualified',
  files: [
    java(
      'app/Main.java',
      'package app;',
      'import core.model.User;',
      'import core.service.*;',
      'public class Main {',
      '    private final UserService users = new UserService();',
      '    public static void main(String[] args) {',
      '        User u = new User("ana");',
      '        core.util.Log.info(u.name());',
      '        new Main().users.save(u);',
      '    }',
      '}',
    ),
    java('core/model/User.java', 'package core.model;', 'public record User(String name) {}'),
    java(
      'core/service/UserService.java',
      'package core.service;',
      'import core.model.User;',
      'public class UserService implements core.util.Service {',
      '    public void save(User u) {}',
      '}',
    ),
    java(
      'core/util/Log.java',
      'package core.util;',
      'public final class Log { public static void info(String m) {} }',
    ),
    java('core/util/Service.java', 'package core.util;', 'public interface Service {}'),
  ],
  types: {
    'app.Main': {
      kind: 'class',
      methods: ['+static main(args: String[]): void'],
      calls: {
        main: ['core.util.Log.info', 'core.model.User.name', 'core.service.UserService.save'],
      },
      instantiates: { main: ['core.model.User', 'app.Main'] },
    },
    'core.service.UserService': { kind: 'class', implements: ['core.util.Service'] },
  },
  relations: [
    'composition app.Main -> core.service.UserService [users 1]',
    'dependency app.Main -> core.model.User',
    'dependency app.Main -> core.util.Log',
    'dependency core.service.UserService -> core.model.User',
    'realization core.service.UserService -> core.util.Service',
  ],
} satisfies ModelFixture;
