namespace Dekora.Api.Entities;

// How often a product was offered in the shop's suggestion rows (product page set, after adding,
// bag) and how often a customer added it from there, per day. Feeds AddonRanker so the order
// learns from real customers.
public class SuggestionStat
{
    public Guid Id { get; set; }
    public DateOnly Date { get; set; }
    public Guid ProductId { get; set; }
    public int Shown { get; set; }
    public int Added { get; set; }
}
