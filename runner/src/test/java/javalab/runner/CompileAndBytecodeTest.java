package javalab.runner;

import static javalab.runner.support.Support.file;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.util.List;
import javalab.runner.bytecode.BytecodeService;
import javalab.runner.compile.CompileService;
import javalab.runner.trace.TypeNames;
import org.junit.jupiter.api.Test;

class CompileAndBytecodeTest {

  @Test
  void errorsHaveFileLineColumnAndEnd() {
    ObjectNode res =
        CompileService.compile(new CompileService.Request(
            List.of(file("demo/Main.java", "package demo;\n\npublic class Main {\n    int x = undefinedName;\n}\n")),
            null));
    assertFalse(res.get("ok").asBoolean());
    JsonNode d = res.get("diagnostics").get(0);
    assertEquals("demo/Main.java", d.get("file").asText());
    assertEquals(4, d.get("line").asInt());
    assertEquals(13, d.get("column").asInt());
    assertEquals(4, d.get("endLine").asInt());
    assertEquals(26, d.get("endColumn").asInt());
    assertEquals("error", d.get("severity").asText());
    assertTrue(d.get("message").asText().contains("cannot find symbol"));
  }

  @Test
  void warningsAndMainClassesOnSuccess() {
    ObjectNode res =
        CompileService.compile(new CompileService.Request(
            List.of(
                file("demo/Main.java", """
                    package demo;

                    import java.util.ArrayList;
                    import java.util.List;

                    public class Main {
                        public static void main(String[] args) {
                            List raw = new ArrayList();
                            System.out.println(raw);
                        }

                        static class Inner {}
                    }
                    """)),
            null));
    assertTrue(res.get("ok").asBoolean(), res.toString());
    assertTrue(res.get("diagnostics").size() > 0, "expected a rawtypes warning");
    assertEquals("warning", res.get("diagnostics").get(0).get("severity").asText());
    assertEquals("[\"demo.Main\",\"demo.Main$Inner\"]", res.get("classes").toString());
    assertEquals("[\"demo.Main\"]", res.get("mainClasses").toString());
  }

  @Test
  void javaVersionSelectsTheLanguageLevel() {
    SourceFile patternSwitch = file("demo/S.java", """
        package demo;

        class S {
            static String kind(Object o) {
                return switch (o) {
                    case Integer i -> "int " + i;
                    default -> "other";
                };
            }
        }
        """);
    assertTrue(CompileService.compile(new CompileService.Request(List.of(patternSwitch), 21)).get("ok").asBoolean());
    assertFalse(CompileService.compile(new CompileService.Request(List.of(patternSwitch), 17)).get("ok").asBoolean());
    assertThrows(BadRequestException.class,
        () -> CompileService.compile(new CompileService.Request(List.of(patternSwitch), 11)));
  }

  @Test
  void rejectsBadPathsAndDuplicates() {
    assertThrows(BadRequestException.class,
        () -> CompileService.compile(new CompileService.Request(List.of(file("Demo/Main.java", "")), null)));
    assertThrows(BadRequestException.class,
        () -> CompileService.compile(new CompileService.Request(List.of(file("../x/Main.java", "")), null)));
    assertThrows(BadRequestException.class,
        () -> CompileService.compile(new CompileService.Request(
            List.of(file("a/A.java", ""), file("a/A.java", "")), null)));
  }

  @Test
  void userCodeCannotSeeTheRunnersLibraries() {
    ObjectNode res =
        CompileService.compile(new CompileService.Request(
            List.of(file("demo/Main.java", "package demo;\nclass Main { com.fasterxml.jackson.databind.ObjectMapper m; }\n")),
            null));
    assertFalse(res.get("ok").asBoolean());
  }

  @Test
  void bytecodeIsJavapPerClass() throws IOException {
    ObjectNode res =
        BytecodeService.bytecode(new BytecodeService.Request(
            List.of(file("demo/Main.java", """
                package demo;

                public class Main {
                    static int twice(int x) {
                        return x * 2;
                    }

                    record Point(int x, int y) {}
                }
                """)),
            null, null));
    assertTrue(res.get("ok").asBoolean());
    assertEquals(2, res.get("classes").size());
    JsonNode main = res.get("classes").get(0);
    assertEquals("demo.Main", main.get("className").asText());
    assertEquals("demo/Main.java", main.get("file").asText());
    String javap = main.get("javap").asText();
    assertTrue(javap.contains("imul"), javap);
    assertTrue(javap.contains("LineNumberTable"), javap);
    assertTrue(javap.contains("Constant pool"), javap);
    assertFalse(javap.contains("Classfile "), "temp path header should be removed");
  }

  @Test
  void typeNamesAreShort() {
    assertEquals("List<String>", TypeNames.simple("Ljava/util/List<Ljava/lang/String;>;"));
    assertEquals("Map<String, List<Integer>>",
        TypeNames.simple("Ljava/util/Map<Ljava/lang/String;Ljava/util/List<Ljava/lang/Integer;>;>;"));
    assertEquals("int[][]", TypeNames.simple("[[I"));
    assertEquals("Main.Inner", TypeNames.simple("Ldemo/Main$Inner;"));
    assertEquals("List<? extends Number>", TypeNames.simple("Ljava/util/List<+Ljava/lang/Number;>;"));
    assertEquals("Comparator<? super T>", TypeNames.simple("Ljava/util/Comparator<-TT;>;"));
    assertEquals("Class<?>", TypeNames.simple("Ljava/lang/Class<*>;"));
    assertEquals("Map.Entry", TypeNames.simpleClassName("java.util.Map$Entry"));
    assertEquals("String[]", TypeNames.simpleClassName("java.lang.String[]"));
  }
}
