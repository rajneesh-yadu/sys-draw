import { java, type ModelFixture } from './types';

export default {
  name: '04 collections, maps, optionals and arrays: multiplicity',
  files: [
    java(
      'shop/Order.java',
      'package shop;',
      'import java.util.*;',
      'public class Order {',
      '    private final List<Line> lines = new ArrayList<>();',
      '    private final Map<String, Discount> discounts = new HashMap<>();',
      '    private Optional<Customer> customer = Optional.empty();',
      '    private Address[] addresses;',
      '    private Customer owner;',
      '    private List<List<Tag>> tagGroups;',
      '    public void setOwner(Customer c) { owner = c; }',
      '    public void add(Line line) { lines.add(line); }',
      '}',
    ),
    java('shop/Line.java', 'package shop;', 'class Line {}'),
    java('shop/Discount.java', 'package shop;', 'class Discount {}'),
    java('shop/Customer.java', 'package shop;', 'class Customer {}'),
    java('shop/Address.java', 'package shop;', 'class Address {}'),
    java('shop/Tag.java', 'package shop;', 'class Tag {}'),
  ],
  types: { 'shop.Order': { kind: 'class', calls: { add: ['List.add'] } } },
  relations: [
    'aggregation shop.Order -> shop.Customer [owner 1]',
    'aggregation shop.Order -> shop.Line [lines 0..*]',
    'association shop.Order -> shop.Address [addresses 0..*]',
    'association shop.Order -> shop.Customer [customer 0..1]',
    'association shop.Order -> shop.Tag [tagGroups 0..*]',
    'composition shop.Order -> shop.Discount [discounts 0..*]',
  ],
} satisfies ModelFixture;
