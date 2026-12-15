namespace Dekora.Api.DTOs;

public record CustomerListItemDto(
    Guid Id, string FullName, string Email, string? Phone, int Points, DateTimeOffset CreatedAt,
    int OrderCount, decimal TotalSpent);

public record CustomerDetailDto(
    Guid Id, string FullName, string Email, string? Phone, int Points, DateTimeOffset CreatedAt,
    int OrderCount, decimal TotalSpent,
    IReadOnlyList<CustomerOrderDto>? Orders = null,
    IReadOnlyList<CoinAdjustmentDto>? CoinHistory = null,
    int PendingCoins = 0);

public record CustomerOrderDto(Guid Id, string OrderNumber, DateTimeOffset CreatedAt, string Status, decimal Total, string FirstItemName, int ItemCount, int PointsEarned, int PointsSpent);

public record CoinAdjustmentDto(Guid Id, int Amount, string Reason, string AdminName, DateTimeOffset CreatedAt);

public record AdjustCoinsRequest(int Amount, string Reason);
