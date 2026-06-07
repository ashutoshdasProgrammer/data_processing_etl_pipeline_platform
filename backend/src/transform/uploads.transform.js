

function transformUser(user){

    return {

        name:user.name.trim(),

        email:user.email
        .trim()
        .toLowerCase(),

        age:Number(user.age)
    };
}

module.exports = transformUser