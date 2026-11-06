/** Types usable without an import (java.lang and the standard annotations). */
export const JAVA_LANG = new Set(
  (
    'Object String StringBuilder StringBuffer CharSequence Integer Long Short Byte Double Float ' +
    'Character Boolean Number Void Math StrictMath System Runtime Process ProcessBuilder Thread ' +
    'ThreadLocal InheritableThreadLocal Runnable Iterable Comparable AutoCloseable Cloneable Enum ' +
    'Record Class ClassLoader Throwable Exception RuntimeException Error AssertionError ' +
    'IllegalArgumentException IllegalStateException NullPointerException ' +
    'UnsupportedOperationException IndexOutOfBoundsException ArrayIndexOutOfBoundsException ' +
    'StringIndexOutOfBoundsException ArithmeticException ClassCastException NumberFormatException ' +
    'InterruptedException CloneNotSupportedException ReflectiveOperationException ' +
    'ClassNotFoundException NegativeArraySizeException ArrayStoreException SecurityException ' +
    'IllegalMonitorStateException StackOverflowError OutOfMemoryError ExceptionInInitializerError ' +
    'Override Deprecated FunctionalInterface SuppressWarnings SafeVarargs MatchException ' +
    'ScopedValue StackWalker'
  ).split(' '),
);
