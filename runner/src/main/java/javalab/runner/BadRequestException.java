package javalab.runner;

/** A request the runner cannot act on; answered with HTTP 400 and the message. */
public class BadRequestException extends RuntimeException {
  private static final long serialVersionUID = 1L;

  public BadRequestException(String message) {
    super(message);
  }
}
