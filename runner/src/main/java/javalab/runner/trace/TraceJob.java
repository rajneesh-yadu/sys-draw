package javalab.runner.trace;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javalab.runner.Limits;
import javalab.runner.SourceFile;

/**
 * Everything the tracer needs for one run. The code is already compiled into
 * {@code workDir/classes}.
 *
 * @param files the source files (copied into the trace)
 * @param mainClass the class whose run is shown (its file must be in {@code files})
 * @param bootMain the child entry point ({@code TraceMain} for programs, {@code TestMain} for a test)
 * @param bootArgs its arguments
 * @param extraClasspath jars the child needs besides the user classes and the boot classes
 * @param classToFile binary class name to source path, from the compiler
 * @param renderHints classes whose JDK internals should be sent ({@code java.util.HashMap})
 * @param stdin text fed to {@code System.in}
 */
public record TraceJob(
    Path workDir,
    List<SourceFile> files,
    String mainClass,
    String bootMain,
    List<String> bootArgs,
    List<Path> extraClasspath,
    Map<String, String> classToFile,
    Set<String> renderHints,
    String stdin,
    Limits limits) {}
