/**
 * Pattern-detection fixtures (J14): one small realistic program per pattern, the match it must
 * produce (pattern, anchor, roles, minimum confidence), plus look-alikes that must not match.
 */
import type { SourceFile } from '@/core';
import type { Confidence, DetectedPattern } from '../patterns';

export const java = (path: string, ...lines: string[]): SourceFile => ({
  path,
  content: `${lines.join('\n')}\n`,
});

export interface PatternFixture {
  name: string;
  files: SourceFile[];
  expect: {
    pattern: DetectedPattern;
    anchor: string;
    confidence: Confidence;
    /** fqn → role, must all be present. */
    roles: Record<string, string>;
  }[];
  /** Patterns that must not be reported for this code. */
  absent?: DetectedPattern[];
}

export const PATTERN_FIXTURES: PatternFixture[] = [
  {
    name: 'strategy: pricing',
    files: [
      java(
        'fees/FeeStrategy.java',
        'package fees;',
        'public interface FeeStrategy { int feeFor(int hours); }',
      ),
      java(
        'fees/HourlyFee.java',
        'package fees;',
        'public class HourlyFee implements FeeStrategy {',
        '  public int feeFor(int hours) { return 40 * hours; }',
        '}',
      ),
      java(
        'fees/FlatFee.java',
        'package fees;',
        'public class FlatFee implements FeeStrategy {',
        '  public int feeFor(int hours) { return 100; }',
        '}',
      ),
      java(
        'fees/Checkout.java',
        'package fees;',
        'public class Checkout {',
        '  private final FeeStrategy pricing;',
        '  public Checkout(FeeStrategy pricing) { this.pricing = pricing; }',
        '  public int total(int hours) { return pricing.feeFor(hours); }',
        '}',
      ),
    ],
    expect: [
      {
        pattern: 'strategy',
        anchor: 'fees.Checkout',
        confidence: 'high',
        roles: {
          'fees.Checkout': 'Context',
          'fees.FeeStrategy': 'Strategy',
          'fees.HourlyFee': 'ConcreteStrategy',
          'fees.FlatFee': 'ConcreteStrategy',
        },
      },
    ],
    absent: ['state', 'decorator'],
  },
  {
    name: 'state: vending machine',
    files: [
      java(
        'vend/State.java',
        'package vend;',
        'public interface State { void insertCoin(Machine m); void select(Machine m); }',
      ),
      java(
        'vend/Idle.java',
        'package vend;',
        'public class Idle implements State {',
        '  public void insertCoin(Machine m) { m.setState(new HasCoin()); }',
        '  public void select(Machine m) { System.out.println("insert a coin"); }',
        '}',
      ),
      java(
        'vend/HasCoin.java',
        'package vend;',
        'public class HasCoin implements State {',
        '  public void insertCoin(Machine m) { System.out.println("already paid"); }',
        '  public void select(Machine m) { m.setState(new Idle()); }',
        '}',
      ),
      java(
        'vend/Machine.java',
        'package vend;',
        'public class Machine {',
        '  private State state = new Idle();',
        '  void setState(State s) { this.state = s; }',
        '  public void insertCoin() { state.insertCoin(this); }',
        '  public void select() { state.select(this); }',
        '}',
      ),
    ],
    expect: [
      {
        pattern: 'state',
        anchor: 'vend.Machine',
        confidence: 'high',
        roles: {
          'vend.Machine': 'Context',
          'vend.State': 'State',
          'vend.Idle': 'ConcreteState',
          'vend.HasCoin': 'ConcreteState',
        },
      },
    ],
    absent: ['strategy'],
  },
  {
    name: 'observer: display boards',
    files: [
      java(
        'lot/SpotListener.java',
        'package lot;',
        'public interface SpotListener { void freed(int spot); }',
      ),
      java(
        'lot/DisplayBoard.java',
        'package lot;',
        'public class DisplayBoard implements SpotListener {',
        '  public void freed(int spot) { System.out.println("free: " + spot); }',
        '}',
      ),
      java(
        'lot/Floor.java',
        'package lot;',
        'import java.util.ArrayList;',
        'import java.util.List;',
        'public class Floor {',
        '  private final List<SpotListener> listeners = new ArrayList<>();',
        '  public void subscribe(SpotListener l) { listeners.add(l); }',
        '  public void free(int spot) { for (SpotListener l : listeners) l.freed(spot); }',
        '}',
      ),
    ],
    expect: [
      {
        pattern: 'observer',
        anchor: 'lot.Floor',
        confidence: 'high',
        roles: {
          'lot.Floor': 'Subject',
          'lot.SpotListener': 'Observer',
          'lot.DisplayBoard': 'ConcreteObserver',
        },
      },
    ],
  },
  {
    name: 'singleton: holder idiom and enum',
    files: [
      java(
        'cfg/Config.java',
        'package cfg;',
        'public class Config {',
        '  private Config() {}',
        '  private static class Holder { static final Config INSTANCE = new Config(); }',
        '  public static Config getInstance() { return Holder.INSTANCE; }',
        '}',
      ),
      java(
        'cfg/Ids.java',
        'package cfg;',
        'public enum Ids {',
        '  INSTANCE;',
        '  private long next;',
        '  public synchronized long next() { return ++next; }',
        '}',
      ),
    ],
    expect: [
      {
        pattern: 'singleton',
        anchor: 'cfg.Config',
        confidence: 'high',
        roles: { 'cfg.Config': 'Singleton' },
      },
      {
        pattern: 'singleton',
        anchor: 'cfg.Ids',
        confidence: 'high',
        roles: { 'cfg.Ids': 'Singleton' },
      },
    ],
  },
  {
    name: 'decorator: notifier',
    files: [
      java(
        'note/Notifier.java',
        'package note;',
        'public interface Notifier { void send(String text); }',
      ),
      java(
        'note/EmailNotifier.java',
        'package note;',
        'public class EmailNotifier implements Notifier {',
        '  public void send(String text) { System.out.println("mail " + text); }',
        '}',
      ),
      java(
        'note/SmsDecorator.java',
        'package note;',
        'public class SmsDecorator implements Notifier {',
        '  private final Notifier inner;',
        '  public SmsDecorator(Notifier inner) { this.inner = inner; }',
        '  public void send(String text) { inner.send(text); System.out.println("sms " + text); }',
        '}',
      ),
    ],
    expect: [
      {
        pattern: 'decorator',
        anchor: 'note.SmsDecorator',
        confidence: 'high',
        roles: {
          'note.Notifier': 'Component',
          'note.SmsDecorator': 'Decorator',
          'note.EmailNotifier': 'ConcreteComponent',
        },
      },
    ],
    absent: ['strategy'],
  },
  {
    name: 'factory: vehicles',
    files: [
      java('veh/Vehicle.java', 'package veh;', 'public interface Vehicle { int wheels(); }'),
      java(
        'veh/Car.java',
        'package veh;',
        'public class Car implements Vehicle { public int wheels() { return 4; } }',
      ),
      java(
        'veh/Bike.java',
        'package veh;',
        'public class Bike implements Vehicle { public int wheels() { return 2; } }',
      ),
      java(
        'veh/VehicleFactory.java',
        'package veh;',
        'public class VehicleFactory {',
        '  public static Vehicle create(String kind) {',
        '    return kind.equals("bike") ? new Bike() : new Car();',
        '  }',
        '}',
      ),
    ],
    expect: [
      {
        pattern: 'factory',
        anchor: 'veh.VehicleFactory',
        confidence: 'high',
        roles: {
          'veh.VehicleFactory': 'Creator',
          'veh.Vehicle': 'Product',
          'veh.Car': 'ConcreteProduct',
          'veh.Bike': 'ConcreteProduct',
        },
      },
    ],
  },
  {
    name: 'factory method: documents',
    files: [
      java('doc/Page.java', 'package doc;', 'public interface Page { String render(); }'),
      java(
        'doc/ResumePage.java',
        'package doc;',
        'public class ResumePage implements Page { public String render() { return "cv"; } }',
      ),
      java(
        'doc/Document.java',
        'package doc;',
        'public abstract class Document {',
        '  protected abstract Page createPage();',
        '  public String print() { return createPage().render(); }',
        '}',
      ),
      java(
        'doc/Resume.java',
        'package doc;',
        'public class Resume extends Document {',
        '  protected Page createPage() { return new ResumePage(); }',
        '}',
      ),
    ],
    expect: [
      {
        pattern: 'factory',
        anchor: 'doc.Document',
        confidence: 'high',
        roles: {
          'doc.Document': 'Creator',
          'doc.Resume': 'ConcreteCreator',
          'doc.Page': 'Product',
          'doc.ResumePage': 'ConcreteProduct',
        },
      },
    ],
  },
  {
    name: 'builder: pizza',
    files: [
      java(
        'food/Pizza.java',
        'package food;',
        'public class Pizza {',
        '  private final String size;',
        '  private final boolean cheese;',
        '  private Pizza(Builder b) { this.size = b.size; this.cheese = b.cheese; }',
        '  public static class Builder {',
        '    private String size = "M";',
        '    private boolean cheese;',
        '    public Builder size(String s) { this.size = s; return this; }',
        '    public Builder cheese() { this.cheese = true; return this; }',
        '    public Pizza build() { return new Pizza(this); }',
        '  }',
        '}',
      ),
    ],
    expect: [
      {
        pattern: 'builder',
        anchor: 'food.Pizza$Builder',
        confidence: 'high',
        roles: { 'food.Pizza$Builder': 'Builder', 'food.Pizza': 'Product' },
      },
    ],
  },
  {
    name: 'look-alikes: plain classes',
    files: [
      java(
        'lot/ParkingLot.java',
        'package lot;',
        'import java.util.ArrayList;',
        'import java.util.List;',
        'public class ParkingLot {',
        '  private final List<Spot> spots = new ArrayList<>();',
        '  public ParkingLot() { spots.add(new Spot()); }',
        '  public Spot first() { return spots.get(0); }',
        '}',
      ),
      java(
        'lot/Spot.java',
        'package lot;',
        'public class Spot {',
        '  private boolean free = true;',
        '  public Spot occupy() { free = false; return this; }',
        '}',
      ),
    ],
    expect: [],
    absent: ['strategy', 'state', 'observer', 'singleton', 'decorator', 'factory', 'builder'],
  },
];
