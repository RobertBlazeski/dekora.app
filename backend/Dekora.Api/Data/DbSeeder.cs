using Dekora.Api.Constants;
using Dekora.Api.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Data;

public static class DbSeeder
{
    // Ensures the roles the API authorizes against exist, and that a single
    // NotificationSettings row is always present for the admin dashboard to read/edit.
    public static async Task SeedAsync(IServiceProvider services)
    {
        var roleManager = services.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        foreach (var role in new[] { Roles.Admin, Roles.Customer })
        {
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole<Guid>(role));
        }

        var db = services.GetRequiredService<DekoraDbContext>();

        // Seeded with the same 5 names the site originally shipped with — kept exact so the
        // existing "categories.*" translation keys in the customer app still match them. Any
        // category the owner adds later just displays as its raw name (see resolveLocalizedText
        // conventions elsewhere) since there's no translation entry for it.
        if (!await db.Categories.AnyAsync())
        {
            var defaults = new[] { "Birthdays", "Weddings", "NewBaby", "Graduation", "JustBecause" };
            for (var i = 0; i < defaults.Length; i++)
                db.Categories.Add(new Category { Name = defaults[i], SortOrder = i });
            await db.SaveChangesAsync();
        }

        // All 80 official municipalities of North Macedonia plus the City of Skopje, in their
        // official Cyrillic names — Tetovo pinned first since it's where the shop is based, the
        // rest alphabetical. The owner can still add more from the manual-order city picker
        // (e.g. a specific village/neighborhood a customer asks for), same as categories.
        if (!await db.DeliveryCities.AnyAsync())
        {
            var cities = new[]
            {
                "Тетово",
                "Аеродром", "Арачиново", "Берово", "Битола", "Богданци", "Боговиње", "Босилово",
                "Брвеница", "Бутел", "Валандово", "Василево", "Вевчани", "Велес", "Виница",
                "Врапчиште", "Гази Баба", "Гевгелија", "Гостивар", "Градско", "Ѓорче Петров",
                "Дебар", "Дебарца", "Делчево", "Демир Капија", "Демир Хисар", "Дојране",
                "Долнени", "Желино", "Зелениково", "Зрновци", "Илинден", "Јегуновце",
                "Кавадарци", "Карбинци", "Карпош", "Кисела Вода", "Кичево", "Конче", "Кочани",
                "Кратово", "Крива Паланка", "Кривогаштани", "Крушево", "Куманово", "Липково",
                "Лозово", "Маврово и Ростуша", "Македонска Каменица", "Македонски Брод",
                "Могила", "Неготино", "Новаци", "Ново Село", "Охрид", "Петровец", "Пехчево",
                "Пласница", "Прилеп", "Пробиштип", "Радовиш", "Ранковце", "Ресен", "Росоман",
                "Сарај", "Свети Николе", "Скопје", "Сопиште", "Старо Нагоричане", "Струга",
                "Струмица", "Студеничани", "Теарце", "Центар", "Центар Жупа", "Чаир", "Чашка",
                "Чешиново", "Чучер Сандево", "Штип", "Шуто Оризари",
            };
            for (var i = 0; i < cities.Length; i++)
                db.DeliveryCities.Add(new DeliveryCity { Name = cities[i], SortOrder = i });
            await db.SaveChangesAsync();
        }

        if (!await db.NotificationSettings.AnyAsync())
        {
            db.NotificationSettings.Add(new NotificationSettings());
            await db.SaveChangesAsync();
        }

        if (!await db.HomepageContent.AnyAsync())
        {
            db.HomepageContent.Add(new HomepageContent
            {
                BannerTitle = "Give a moment they'll keep.",
                BannerSubtitle = "Handmade satin bouquets, balloon boxes, baskets and event decor from Tetovo.",
                BannerCtaLabel = "Design your box",
                BannerCtaLink = "/shop",
            });
            await db.SaveChangesAsync();
        }

        if (!await db.ContactInfo.AnyAsync())
        {
            db.ContactInfo.Add(new ContactInfo
            {
                InstagramHandle = "@dekora.mk",
                Email = "dekora.mk.official@gmail.com",
                Location = "Tetovo · online only",
                PhoneNumbers = ["078 296 443", "077 705 850"],
            });
            await db.SaveChangesAsync();
        }

        if (!await db.FaqEntries.AnyAsync())
        {
            db.FaqEntries.AddRange(
                new FaqEntry
                {
                    Question = "Колку чини доставата и колку трае?", QuestionEn = "How much is delivery and how long does it take?", QuestionSq = "Sa kushton dërgesa dhe sa zgjat?",
                    Answer = "Испраќаме низ цела Македонија со ELS Kargo, за 3–7 дена. Доставата чини 170 ден, а за нарачки над 3 000 ден е бесплатна. Во Тетово не испраќаме со курир: ќе ве повикаме да договориме кога и каде да го преземете подарокот, без трошок. Нема достава во недела.",
                    AnswerEn = "We ship across North Macedonia with ELS Kargo in 3–7 days. Delivery is 170 ден, and free on orders over 3 000 ден. In Tetovo we don't use a courier: we call you to arrange when and where to pick up your gift, at no cost. No deliveries on Sundays.",
                    AnswerSq = "Dërgojmë në gjithë Maqedoninë me ELS Kargo, për 3–7 ditë. Dërgesa kushton 170 ден dhe është falas për porosi mbi 3 000 ден. Në Tetovë nuk dërgojmë me korrier: ju telefonojmë për të caktuar kur dhe ku ta merrni dhuratën, pa kosto. Nuk ka dërgesa të dielën.",
                    SortOrder = 0,
                },
                new FaqEntry
                {
                    Question = "Како се плаќа?", QuestionEn = "How do I pay?", QuestionSq = "Si paguhet?",
                    Answer = "Плаќате во готово: на курирот при достава, или при преземање во Тетово. Пред да почнеме со изработка, ве повикуваме да ја потврдиме нарачката.",
                    AnswerEn = "You pay in cash: to the courier on delivery, or when you pick up in Tetovo. Before we start making your gift, we call you to confirm the order.",
                    AnswerSq = "Paguani me para në dorë: korrierit në dorëzim, ose kur e merrni në Tetovë. Para se të fillojmë punën, ju telefonojmë për ta konfirmuar porosinë.",
                    SortOrder = 1,
                },
                new FaqEntry
                {
                    Question = "Како функционираат Dekora монетите?", QuestionEn = "How do Dekora coins work?", QuestionSq = "Si funksionojnë monedhat Dekora?",
                    Answer = "За секои 10 ден што ќе ги потрошите добивате 1 монета. Монетите ги користите кога ќе соберете најмалку 300, а 300 монети се 150 ден попуст (секоја монета вреди 0,50 ден). На пример, нарачка од 2 000 ден носи 200 монети, а уште една таква нарачка ве носи над 300. Добивате и 20 монети кога ќе отворите профил и 30 за секоја одобрена оценка. Монетите стигнуваат на профилот кога нарачката ќе биде доставена и се собираат само кога сте најавени.",
                    AnswerEn = "For every 10 ден you spend you get 1 coin. You can spend them once you have at least 300, and 300 coins take 150 ден off (each coin is worth 0.50 ден). For example, a 2 000 ден order earns 200 coins, and one more order like that takes you past 300. You also get 20 coins for creating an account and 30 for every approved review. Coins land in your account once the order is delivered, and you collect them only when you're signed in.",
                    AnswerSq = "Për çdo 10 ден që shpenzoni merrni 1 monedhë. I përdorni kur të keni të paktën 300, dhe 300 monedha janë 150 ден zbritje (çdo monedhë vlen 0,50 ден). Për shembull, një porosi prej 2 000 ден sjell 200 monedha, dhe edhe një porosi e tillë ju çon mbi 300. Merrni edhe 20 monedha kur hapni llogari dhe 30 për çdo vlerësim të miratuar. Monedhat vijnë në llogari kur porosia dorëzohet dhe mblidhen vetëm kur jeni të kyçur.",
                    SortOrder = 2,
                },
                new FaqEntry
                {
                    Question = "Може ли да нарачам без профил?", QuestionEn = "Can I order without an account?", QuestionSq = "A mund të porosis pa llogari?",
                    Answer = "Да. Може да нарачате и без профил, а нарачката да ја следите со бројот на нарачката и телефонот. Со профил собирате монети и ги гледате сите нарачки на едно место.",
                    AnswerEn = "Yes. You can order without an account and track your order with its number and your phone. With an account you collect coins and see all your orders in one place.",
                    AnswerSq = "Po. Mund të porosisni pa llogari dhe ta ndiqni porosinë me numrin e saj dhe telefonin. Me llogari mblidhni monedha dhe i shihni të gjitha porositë në një vend.",
                    SortOrder = 3,
                },
                new FaqEntry
                {
                    Question = "Што ако нешто е распродадено?", QuestionEn = "What if something is sold out?", QuestionSq = "Po nëse diçka është shitur?",
                    Answer = "Распродадените производи и бои се јасно означени и не може да се додадат во кошничката. Зачувајте го производот со (♡) и ќе ви јавиме кога пак ќе го имаме.",
                    AnswerEn = "Sold-out products and colours are clearly marked and can't be added to the bag. Save the product with (♡) and we'll let you know when it's back.",
                    AnswerSq = "Produktet dhe ngjyrat e shitura shënohen qartë dhe nuk mund të shtohen në shportë. Ruajeni produktin me (♡) dhe do t'ju njoftojmë kur të kthehet.",
                    SortOrder = 4,
                },
                new FaqEntry
                {
                    Question = "Може ли подарок по моја желба?", QuestionEn = "Can you make something custom?", QuestionSq = "A mund të bëni diçka sipas dëshirës sime?",
                    Answer = "Секако. Пишете ни на Instagram или јавете се и заедно ќе осмислиме подарок по ваша желба: бои, натпис, тема или посебна прилика.",
                    AnswerEn = "Of course. Message us on Instagram or call us, and together we'll plan a gift your way: colours, lettering, a theme or a special occasion.",
                    AnswerSq = "Sigurisht. Na shkruani në Instagram ose na telefononi dhe së bashku do të krijojmë një dhuratë sipas dëshirës suaj: ngjyra, mbishkrim, temë ose rast të veçantë.",
                    SortOrder = 5,
                });
            await db.SaveChangesAsync();
        }
    }
}
