import { describe, it, expect } from "vitest";
import { EmailGates } from "../patterns/email-gates.js";

describe("EmailGates", () => {
  const gates = new EmailGates();

  it("passes all gates for a well-crafted email", () => {
    const result = gates.validate({
      subject: "Noticed something in Acme Corp's OSHA filings",
      body: [
        "I was looking at Acme Corp's recent filings and noticed",
        "your experience modification rate jumped 23% last quarter.",
        "That typically correlates with a spike in claims frequency",
        "that compounds over the next renewal cycle. Most brokers",
        "surface this at renewal, which is 4 months too late to",
        "influence the mod. Given your current trajectory, are you",
        "seeing this reflected in your Q3 claims data yet?",
      ].join(" "),
      company_name: "Acme Corp",
    });

    expect(result.passed).toBe(true);
    expect(result.score).toBe(100);
    expect(result.gates.every((g) => g.passed)).toBe(true);
  });

  it("fails recipientSpecificity for generic plural language", () => {
    const result = gates.validate({
      subject: "Quick question",
      body: [
        "We help companies like yours reduce their workers comp",
        "costs by an average of 23%. Our data shows that mid-market",
        "firms in manufacturing see the biggest improvements.",
        "Are you seeing claims increases this quarter?",
      ].join(" "),
      company_name: "Acme Corp",
    });

    const recipientGate = result.gates.find(
      (g) => g.gate === "recipientSpecificity"
    );
    expect(recipientGate?.passed).toBe(false);
  });

  it("fails wordCount for an email that is too long", () => {
    const longBody = Array(120).fill("word").join(" ") + "?";

    const result = gates.validate({
      subject: "Data point",
      body: longBody,
      company_name: "word",
    });

    const wordCountGate = result.gates.find((g) => g.gate === "wordCount");
    expect(wordCountGate?.passed).toBe(false);
    expect(wordCountGate?.reason).toContain("120");
  });

  it("fails noProductMentions when email pitches a product", () => {
    const result = gates.validate({
      subject: "Quick question about Acme",
      body: [
        "I noticed Acme Corp had 15 claims last quarter.",
        "Our platform helps companies identify root causes",
        "before they become trends. We offer a dashboard that",
        "tracks every leading indicator in real time.",
        "Would a 15-minute walkthrough be useful?",
      ].join(" "),
      company_name: "Acme Corp",
    });

    const productGate = result.gates.find(
      (g) => g.gate === "noProductMentions"
    );
    expect(productGate?.passed).toBe(false);
    expect(productGate?.reason).toContain("our platform");
  });

  it("fails toneCheck for exclamation marks", () => {
    const result = gates.validate({
      subject: "Acme Corp data",
      body: [
        "I noticed Acme Corp's mod rate is trending up 23%.",
        "This is a huge opportunity to get ahead of renewal!",
        "Are you tracking this in your current claims data?",
      ].join(" "),
      company_name: "Acme Corp",
    });

    const toneGate = result.gates.find((g) => g.gate === "toneCheck");
    expect(toneGate?.passed).toBe(false);
    expect(toneGate?.reason).toContain("exclamation");
  });
});
